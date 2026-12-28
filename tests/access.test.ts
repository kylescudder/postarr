import { expect, test } from 'bun:test'
import { generateKeyPair, SignJWT } from 'jose'
import { accessGate } from '../server/access'

const site = 'https://postarr.thescudders.org'
const issuer = 'https://kylescudder.cloudflareaccess.com'
const keys = await generateKeyPair('RS256')
const guard = accessGate(
  'test-app',
  { client: 'pi.access', key: 'gate-secret' },
  async () => keys.publicKey
)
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

// A Cloudflare service token's session: no email, an empty subject, and the
// token's client ID as common_name.
const signDisplay = (client = 'pi.access', audience = 'test-app') =>
  new SignJWT({ type: 'app', common_name: client })
    .setProtectedHeader({ alg: 'RS256' })
    .setIssuer(issuer)
    .setAudience(audience)
    .setSubject('')
    .setExpirationTime('5m')
    .sign(keys.privateKey)
const visit = (token: string, path: string, init: RequestInit = {}) =>
  new Request('http://postarr.thescudders.org' + path, {
    ...init,
    headers: {
      origin: site,
      cookie: '__Secure-postarr-auth.session_token=stolen',
      'x-postarr-display': 'forged',
      'cf-access-jwt-assertion': token
    }
  })

test('the display device can only read the display', async () => {
  const token = await signDisplay()
  for (const path of [
    '/',
    '/api/display',
    '/api/poster/90',
    '/_serverFn/viewer',
    '/assets/index.js',
    '/mark.svg'
  ]) {
    const next = await guard(visit(token, path))
    expect(next?.url).toBe(site + path)
    expect(next?.headers.get('x-postarr-display')).toBe('gate-secret')
    expect(next?.headers.get('cookie')).toBeNull()
  }
  for (const path of [
    '/profile',
    '/auth/sign-in',
    '/api/auth/get-session',
    '/api/profile',
    '/api/profile/avatar',
    '/api/display/',
    '/api/poster/90/more',
    '/assets/../profile'
  ])
    expect(await guard(visit(token, path))).toBeNull()
  for (const method of ['POST', 'PUT', 'DELETE'])
    expect(await guard(visit(token, '/api/display', { method }))).toBeNull()
})

test('other service tokens are denied, and a member is never a display', async () => {
  expect(
    await guard(visit(await signDisplay('other.access'), '/api/display'))
  ).toBeNull()
  expect(
    await guard(
      visit(await signDisplay('pi.access', 'different-app'), '/api/display')
    )
  ).toBeNull()
  // With no display configured, a session without a client ID is not a match.
  const closed = accessGate('test-app', undefined, async () => keys.publicKey)
  for (const client of ['pi.access', ''])
    expect(
      await closed(visit(await signDisplay(client), '/api/display'))
    ).toBeNull()
  const member = await guard(visit(await sign(), '/api/display'))
  expect(member?.headers.get('x-postarr-display')).toBeNull()
  expect(member?.headers.get('cookie')).toContain('postarr-auth')
})
