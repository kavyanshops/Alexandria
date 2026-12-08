import { createServer } from 'node:http'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import sirv from 'sirv'
import { viewFromPath } from '../src/routes.js'
import { accountApi } from './accounts.mjs'

const dist = resolve('dist')
if (!existsSync(resolve(dist, 'index.html'))) throw new Error('Run npm run build before npm start.')

const host = process.env.HOST || '127.0.0.1'
const port = Number(process.env.PORT || 4173)
const publicOrigin = process.env.ALEXANDRIA_PUBLIC_ORIGIN
if (publicOrigin) {
  const parsed = new URL(publicOrigin)
  if (parsed.protocol !== 'https:' || publicOrigin !== parsed.origin) {
    throw new Error('ALEXANDRIA_PUBLIC_ORIGIN must be an HTTPS origin without a path or trailing slash.')
  }
}
const api = accountApi(process.env.ALEXANDRIA_DB || '.alexandria/accounts.sqlite', { secure: Boolean(publicOrigin), publicOrigin })
const files = sirv(dist, { etag: true, setHeaders(res, pathname) {
  res.setHeader('Cache-Control', pathname.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache')
} })

const server = createServer({ requestTimeout: 20_000, headersTimeout: 10_000, keepAliveTimeout: 5_000 }, (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; font-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'")
  if (publicOrigin) res.setHeader('Strict-Transport-Security', 'max-age=31536000')
  if (req.method === 'GET' && req.url === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' })
    return res.end('ok')
  }
  void api(req, res, () => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return res.writeHead(405, { Allow: 'GET, HEAD' }).end()
    const pathname = req.url?.split('?')[0]
    if (pathname && viewFromPath(pathname)) req.url = '/index.html'
    files(req, res, () => res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Page not found'))
  })
})
server.listen(port, host, () => console.log(`Alexandria listening at http://${host}:${port}`))
for (const signal of ['SIGTERM', 'SIGINT']) process.once(signal, () => server.close())
