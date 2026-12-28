import path from 'node:path'
import { accessGate } from './access'

import { readEnv } from '../src/server/env'
const env = readEnv()
const displayKey = (process.env.POSTARR_DISPLAY_KEY ||= crypto.randomUUID())
const gate =
  process.env.POSTARR_TUNNEL === '1'
    ? accessGate(process.env.CF_ACCESS_AUD || '', {
        client: process.env.CF_ACCESS_DISPLAY_CLIENT || '',
        key: displayKey
      })
    : null
const root = path.resolve('dist/client')
const app = (await import(path.resolve('dist/server/server.js'))).default as {
  fetch: (request: Request) => Promise<Response>
}
const server = Bun.serve({
  hostname: gate ? '0.0.0.0' : '127.0.0.1',
  port: Number(process.env.PORT || 3228),
  maxRequestBodySize: 3 * 1024 * 1024,
  async fetch(request) {
    if (gate) {
      const trusted = await gate(request)
      if (!trusted)
        return new Response('Cloudflare Access required', {
          status: 403,
          headers: { 'Cache-Control': 'no-store' }
        })
      request = trusted
    }
    const url = new URL(request.url)
    if (url.origin !== env.APP_ORIGIN)
      return new Response('Local requests only', { status: 403 })
    if (['GET', 'HEAD'].includes(request.method)) {
      const name = path.resolve(root, '.' + url.pathname)
      if (name.startsWith(root + path.sep) && !name.endsWith('/')) {
        const f = Bun.file(name)
        if (await f.exists())
          return new Response(request.method === 'HEAD' ? null : f, {
            headers: {
              'Content-Type': f.type,
              'X-Content-Type-Options': 'nosniff'
            }
          })
      }
    }
    const res = await app.fetch(request)
    res.headers.set('X-Frame-Options', 'DENY')
    res.headers.set('Referrer-Policy', 'no-referrer')
    res.headers.set('X-Content-Type-Options', 'nosniff')
    if (!res.headers.has('cache-control'))
      res.headers.set('cache-control', 'no-store')
    return res
  }
})
console.log('Postarr ready at ' + server.url)
