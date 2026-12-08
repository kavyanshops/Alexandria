import { createHash, randomBytes, randomUUID, scrypt as derive, timingSafeEqual } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { promisify } from 'node:util'

const scrypt = promisify(derive)
const sessionAge = 7 * 24 * 60 * 60
const windowMs = 10 * 60 * 1000
const cookieName = 'alexandria_session'
const hashToken = (value) => createHash('sha256').update(value).digest('hex')

export function accountApi(filename, { secure = false, publicOrigin } = {}) {
  if (filename !== ':memory:') mkdirSync(dirname(filename), { recursive: true, mode: 0o700 })
  const db = new DatabaseSync(filename)
  db.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY, username TEXT NOT NULL UNIQUE, salt TEXT NOT NULL, password_hash TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS profiles (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      display_name TEXT NOT NULL, bio TEXT NOT NULL, goal INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS session_expiry ON sessions(expires);
  `)
  const getUser = db.prepare('SELECT * FROM users WHERE username = ?')
  const addUser = db.prepare('INSERT INTO users VALUES (?, ?, ?, ?) ON CONFLICT(username) DO NOTHING')
  const getSession = db.prepare('SELECT users.id, users.username FROM users JOIN sessions ON users.id = sessions.user_id WHERE token_hash = ? AND expires > ?')
  const getProfile = db.prepare('SELECT display_name AS displayName, bio, goal FROM profiles WHERE user_id = ?')
  const saveProfile = db.prepare(`
    INSERT INTO profiles (user_id, display_name, bio, goal) VALUES (?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET display_name = excluded.display_name, bio = excluded.bio, goal = excluded.goal
  `)
  const withProfile = (user) => user ? { ...user, ...(getProfile.get(user.id) ?? { displayName: '', bio: '', goal: 12 }) } : null
  const addSession = db.prepare('INSERT INTO sessions VALUES (?, ?, ?)')
  const removeSession = db.prepare('DELETE FROM sessions WHERE token_hash = ?')
  const clearExpired = db.prepare('DELETE FROM sessions WHERE expires <= ?')
  const attempts = new Map()
  let activeHashes = 0

  function cookie(value, age) {
    return `${cookieName}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${secure ? '; Secure' : ''}`
  }

  function respond(res, status, body) {
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' })
    res.end(JSON.stringify(body))
  }

  return async (req, res, next) => {
    const path = req.url?.split('?')[0]
    if (!path?.startsWith('/api/account/')) return next()
    const token = /(?:^|;\s*)alexandria_session=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie || '')?.[1]
    const now = Date.now()

    try {
      if (req.method === 'GET' && path === '/api/account/session') {
        return respond(res, 200, { user: withProfile(token && getSession.get(hashToken(token), now)) })
      }
      if (req.method !== 'POST' || !['/api/account/register', '/api/account/sign-in', '/api/account/sign-out', '/api/account/profile'].includes(path)) {
        return respond(res, 404, { error: 'Account action not found.' })
      }
      const origin = publicOrigin ?? `${secure ? 'https' : 'http'}://${req.headers.host}`
      if (req.headers.origin !== origin || !req.headers['content-type']?.startsWith('application/json')) {
        return respond(res, 403, { error: 'Open Alexandria directly and try again.' })
      }
      if (path.endsWith('/sign-out')) {
        if (token) removeSession.run(hashToken(token))
        res.setHeader('Set-Cookie', cookie('', 0))
        return respond(res, 200, { user: null })
      }
      const updatingProfile = path.endsWith('/profile')
      const profileUser = updatingProfile && token && getSession.get(hashToken(token), now)
      if (updatingProfile && !profileUser) return respond(res, 401, { error: 'Sign in to edit your profile.' })
      if (!updatingProfile) {
        for (const [key, attempt] of attempts) if (attempt.until <= now) attempts.delete(key)
        const ip = req.socket.remoteAddress || 'local'
        const attempt = attempts.get(ip) || { count: 0, until: now + windowMs }
        if (attempt.count >= 12 || activeHashes >= 4 || (attempts.size >= 10000 && !attempts.has(ip))) {
          return respond(res, 429, { error: 'Too many attempts. Wait a few minutes and try again.' })
        }
        attempt.count += 1
        attempts.set(ip, attempt)
      }

      // Buffer complete UTF-8 sequences while enforcing the wire-size limit.
      const chunks = []
      let size = 0
      for await (const chunk of req) {
        size += chunk.length
        if (size > 4096) {
          res.setHeader('Connection', 'close')
          return respond(res, 413, { error: 'Account request is too large.' })
        }
        chunks.push(chunk)
      }
      let input
      try { input = JSON.parse(Buffer.concat(chunks).toString('utf8')) }
      catch { return respond(res, 400, { error: 'The request could not be read.' }) }
      if (updatingProfile) {
        const { displayName, bio, goal } = input ?? {}
        if (typeof displayName !== 'string' || displayName.length > 60 ||
            typeof bio !== 'string' || bio.length > 280 || !Number.isInteger(goal) || goal < 1 || goal > 365) {
          return respond(res, 400, { error: 'Use a name up to 60 characters, a bio up to 280, and a goal between 1 and 365 books.' })
        }
        saveProfile.run(profileUser.id, displayName.trim(), bio.trim(), goal)
        return respond(res, 200, { user: withProfile(profileUser) })
      }

      const username = typeof input?.username === 'string' ? input.username.trim().toLowerCase() : ''
      const password = input?.password
      if (!/^[a-z0-9][a-z0-9_.-]{2,31}$/.test(username) || typeof password !== 'string' || password.length < 12 || password.length > 128) {
        return respond(res, 400, { error: 'Use a 3–32 character username and a 12–128 character password.' })
      }
      if (activeHashes >= 4) return respond(res, 429, { error: 'Too many attempts. Try again shortly.' })
      const user = getUser.get(username)
      const registering = path.endsWith('/register')
      const salt = registering ? randomBytes(16).toString('hex') : user?.salt ?? '0'.repeat(32)
      activeHashes += 1
      let digest
      try { digest = await scrypt(password, salt, 64, { N: 32768, maxmem: 64 * 1024 * 1024 }) }
      finally { activeHashes -= 1 }
      let id = user?.id
      if (registering) {
        id = randomUUID()
        if (!addUser.run(id, username, salt, digest.toString('hex')).changes) {
          return respond(res, 409, { error: 'That username is already taken.' })
        }
      } else if (!timingSafeEqual(digest, Buffer.from(user?.password_hash ?? '0'.repeat(128), 'hex')) || !user) {
        return respond(res, 401, { error: 'The username or password is incorrect.' })
      }

      if (token) removeSession.run(hashToken(token))
      clearExpired.run(now)
      const session = randomBytes(32).toString('hex')
      addSession.run(hashToken(session), id, now + sessionAge * 1000)
      res.setHeader('Set-Cookie', cookie(session, sessionAge))
      return respond(res, 200, { user: withProfile({ id, username }) })
    } catch {
      return respond(res, 500, { error: 'The account service could not complete the request.' })
    }
  }
}
