import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { test } from 'node:test'
import { accountApi } from './accounts.mjs'

test('account registration, session restoration, sign-out and origin validation', async () => {
  const api = accountApi(':memory:')
  const server = createServer((req, res) => api(req, res, () => res.writeHead(404).end()))
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const origin = `http://127.0.0.1:${server.address().port}`
  const request = (action, { body, cookie, requestOrigin = origin } = {}) => fetch(`${origin}/api/account/${action}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { Origin: requestOrigin, 'Content-Type': 'application/json', ...(cookie && { Cookie: cookie }) },
    body: JSON.stringify(body),
  })

  try {
    const credentials = { username: 'reader-one', password: 'a test passphrase' }
    assert.equal((await request('register', { body: credentials, requestOrigin: 'https://elsewhere.example' })).status, 403)
    const register = await request('register', { body: credentials })
    assert.equal(register.status, 200)
    const account = (await register.json()).user
    const cookieHeader = register.headers.get('set-cookie')
    assert.match(cookieHeader, /HttpOnly; SameSite=Strict/)
    const cookie = cookieHeader.split(';')[0]
    assert.deepEqual(await (await request('session', { cookie })).json(), { user: account })
    const profile = { displayName: 'Óscar', bio: 'A reader of mysteries.', goal: 25 }
    assert.equal((await request('profile', { body: profile })).status, 401)
    assert.equal((await request('profile', { body: { ...profile, goal: 0 }, cookie })).status, 400)
    assert.deepEqual(await (await request('profile', { body: profile, cookie })).json(), { user: { ...account, ...profile } })
    assert.deepEqual(await (await request('session', { cookie })).json(), { user: { ...account, ...profile } })
    assert.equal((await request('sign-in', { body: { ...credentials, password: 'a different passphrase' } })).status, 401)
    assert.equal((await request('register', { body: credentials })).status, 409)
    const logout = await request('sign-out', { body: {}, cookie })
    assert.match(logout.headers.get('set-cookie'), /Max-Age=0/)
    assert.deepEqual(await (await request('session', { cookie })).json(), { user: null })
    const login = await request('sign-in', { body: credentials })
    assert.deepEqual(await login.json(), { user: { ...account, ...profile } })
    assert.notEqual(login.headers.get('set-cookie').split(';')[0], cookie)
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
})
