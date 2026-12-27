import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose'

const issuer = 'https://kylescudder.cloudflareaccess.com'
const hostname = 'postarr.thescudders.org'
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
      !['GET', 'HEAD', 'POST', 'PUT', 'DELETE'].includes(request.method)
    )
      return null
    const write = !['GET', 'HEAD'].includes(request.method)
    if (write && from !== origin) return null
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
    if (cookies?.length) headers.set('cookie', cookies.join('; '))
    if (from) headers.set('origin', from)
    return new Request(origin + url.pathname + url.search, {
      method: request.method,
      headers,
      body: write ? await request.arrayBuffer() : undefined
    })
  }
}
