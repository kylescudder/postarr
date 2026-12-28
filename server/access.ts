import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose'
import { displayHeader } from './display-device'

const issuer = 'https://kylescudder.cloudflareaccess.com'
const hostname = 'postarr.thescudders.org'
const origin = 'https://' + hostname

// A display device can load the display page, its data and its artwork. It can't
// change anything or reach sign-in, profiles or accounts.
const displayPath =
  /^\/(?:$|api\/(?:display|poster\/[^/]+)$|_serverFn\/|assets\/|mark\.svg$)/

// This gate is the only entry point on the tunnel listener. Keep Cloudflare
// credentials and untrusted forwarding headers out of the app.
//
// People arrive with an Access session that names their email. An unattended
// display arrives with a Cloudflare service token, whose session names only the
// token's client ID. Only the one client ID in display.client is let in, and
// display.key tells the app that this gate has checked it.
export function accessGate(
  audience: string,
  display: { client: string; key: string } = { client: '', key: '' },
  keys: JWTVerifyGetKey = createRemoteJWKSet(
    new URL('/cdn-cgi/access/certs', issuer)
  )
) {
  if (!audience.trim()) throw Error('Missing Cloudflare Access audience')
  return async (request: Request) => {
    const url = new URL(request.url)
    const from = request.headers.get('origin')
    const jwt = request.headers.get('cf-access-jwt-assertion')
    if (
      url.host !== hostname ||
      !jwt ||
      !['GET', 'HEAD', 'POST', 'PUT', 'DELETE'].includes(request.method)
    )
      return null
    const write = !['GET', 'HEAD'].includes(request.method)
    if (write && from !== origin) return null
    let viewOnly = false
    try {
      const { payload } = await jwtVerify(jwt, keys, {
        issuer,
        audience,
        algorithms: ['RS256'],
        requiredClaims: ['exp', 'sub']
      })
      if (!payload.email) {
        viewOnly =
          !!display.client &&
          !!display.key &&
          payload.common_name === display.client
        if (!viewOnly || write || !displayPath.test(url.pathname)) return null
      }
    } catch {
      return null
    }
    const headers = new Headers()
    for (const name of [
      'accept',
      'content-type',
      'sec-fetch-site',
      'cf-connecting-ip',
      'user-agent',
      'x-tsr-serverfn',
      'x-tsr-redirect',
      'x-requested-with'
    ]) {
      const value = request.headers.get(name)
      if (value) headers.set(name, value)
    }
    const cookies = request.headers
      .get('cookie')
      ?.split(/;\s*/)
      .filter((c) => /^(?:__Secure-)?postarr-auth\./.test(c))
    if (viewOnly) headers.set(displayHeader, display.key)
    else if (cookies?.length) headers.set('cookie', cookies.join('; '))
    if (from) headers.set('origin', from)
    return new Request(origin + url.pathname + url.search, {
      method: request.method,
      headers,
      body: write ? await request.arrayBuffer() : undefined
    })
  }
}
