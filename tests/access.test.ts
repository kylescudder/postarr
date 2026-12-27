import { expect, test } from 'bun:test'
import { generateKeyPair, SignJWT } from 'jose'
import { accessGate } from '../server/access'

const site = 'https://marquee.thescudders.org'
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
  return new Request('http://marquee.thescudders.org/api/display', {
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
