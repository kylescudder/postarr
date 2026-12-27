import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose'

const issuer = 'https://kylescudder.cloudflareaccess.com'
const hostname = 'marquee.thescudders.org'
const origin = 'https://' + hostname

// This gate is the only entry point on the tunnel listener. Keep Cloudflare
// credentials and untrusted forwarding headers out of the app.
export function accessGate(
  audience: string,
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
      !['GET', 'HEAD', 'POST'].includes(request.method)
    )
      return null
    if ((from !== null || request.method === 'POST') && from !== origin)
      return null
    try {
      await jwtVerify(jwt, keys, {
        issuer,
        audience,
        algorithms: ['RS256'],
        requiredClaims: ['exp', 'sub', 'email']
      })
    } catch {
      return null
    }
    const headers = new Headers()
    for (const name of ['accept', 'content-type', 'sec-fetch-site']) {
      const value = request.headers.get(name)
      if (value) headers.set(name, value)
    }
    const local = 'http://127.0.0.1:3228'
    if (from) headers.set('origin', local)
    return new Request(local + url.pathname + url.search, {
      method: request.method,
      headers,
      body: request.method === 'POST' ? await request.arrayBuffer() : undefined
    })
  }
}
