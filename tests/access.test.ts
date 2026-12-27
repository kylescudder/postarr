import { expect, test } from 'bun:test'
import { generateKeyPair, SignJWT } from 'jose'
import { accessGate } from '../server/access'

const site = 'https://postarr.thescudders.org'
const issuer = 'https://kylescudder.cloudflareaccess.com'
const keys = await generateKeyPair('RS256')
const guard = accessGate('test-app', async () => keys.publicKey)
async function sign(audience = 'test-app', seconds = 90) {
  return new SignJWT({ email: 'member@example.invalid' })
    .setProtectedHeader({ alg: 'RS256' })
    .setIssuer(issuer)
    .setAudience(audience)
    .setSubject('user')
    .setExpirationTime(Math.floor(Date.now() / 1000) + seconds)
    .sign(keys.privateKey)
}
function request(token: string, origin = site) {
  return new Request('http://postarr.thescudders.org/api/display', {
    method: 'POST',
    headers: {
      origin,
      'content-type': 'application/json',
      'cf-access-jwt-assertion': token
    },
    body: JSON.stringify({ device: 'tv' })
  })
}

test('only authenticated same-origin settings requests reach the local handler', async () => {
  const token = await sign()
  const forwarded = await guard(request(token))
  expect(forwarded).toBeInstanceOf(Request)
  if (!(forwarded instanceof Request)) throw Error('denied')
  expect(await forwarded.json()).toEqual({ device: 'tv' })
  expect(forwarded.headers.get('cf-access-jwt-assertion')).toBeNull()
  expect(forwarded.headers.get('origin')).toBe(new URL(forwarded.url).origin)
  expect(
    await guard(request(token, 'https://other.thescudders.org'))
  ).toBeNull()
  expect(
    await guard(new Request('http://127.0.0.1:3228/api/display'))
  ).toBeNull()
})
test('missing, expired, invalid and other application sessions are denied', async () => {
  for (const token of [
    '',
    await sign('test-app', -60),
    'invalid',
    await sign('different-app')
  ]) {
    expect(await guard(request(token))).toBeNull()
  }
})

test('authenticated profile requests keep the public origin, body, client IP and only app cookies', async () => {
  const token = await sign()
  for (const method of ['PUT', 'DELETE']) {
    const next = await guard(
      new Request('http://postarr.thescudders.org/api/profile/avatar', {
        method,
        headers: {
          origin: site,
          'cf-access-jwt-assertion': token,
          'cf-connecting-ip': '192.0.2.1',
          cookie:
            'CF_Authorization=private; __Secure-postarr-auth.session_token=example; other=value',
          'content-type': 'image/jpeg'
        },
        body: method === 'PUT' ? 'sample' : undefined
      })
    )
    expect(next?.url).toBe(site + '/api/profile/avatar')
    expect(next?.headers.get('cookie')).toBe(
      '__Secure-postarr-auth.session_token=example'
    )
    expect(next?.headers.get('origin')).toBe(site)
    expect(next?.headers.get('cf-connecting-ip')).toBe('192.0.2.1')
    if (method === 'PUT') expect(await next?.text()).toBe('sample')
  }
})
