import { test, expect } from 'bun:test'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { display } from '../server/display'

test('rejected changes preserve a working connection and never return a key', async () => {
  const dir = await mkdtemp(tmpdir() + '/postarr-')
  const fixture = Bun.serve({
    hostname: '127.0.0.1',
    port: 0,
    fetch: (req) =>
      req.headers.get('X-Emby-Token') === 'demo-test-only'
        ? Response.json([])
        : new Response(null, { status: 401 })
  })
  const origin = 'http://127.0.0.1:3228'
  const connect = (token: string, url = fixture.url.origin) =>
    display(
      new Request(origin + '/api/display', {
        method: 'POST',
        headers: { origin, 'content-type': 'application/json' },
        body: JSON.stringify({ url, token, device: '' })
      }),
      dir,
      [fixture.url.origin, 'https://emby.thescudders.org']
    )
  try {
    const saved = await connect('demo-test-only')
    expect(saved.status).toBe(200)
    expect(await saved.text()).not.toContain('demo-test-only')
    expect((await connect('wrong')).status).toBe(400)
    expect((await connect('', 'https://emby.thescudders.org')).status).toBe(400)
    const current = await display(new Request(origin + '/api/display'), dir, [
      fixture.url.origin
    ])
    expect(await current.json()).toMatchObject({
      configured: true,
      media: null,
      error: null
    })
  } finally {
    fixture.stop(true)
    await rm(dir, { recursive: true, force: true })
  }
})
test('a sign-in redirect never receives the token or replaces a connection', async () => {
  const dir = await mkdtemp(tmpdir() + '/postarr-')
  let redirected = false
  const upstream = Bun.serve({
    hostname: '127.0.0.1',
    port: 0,
    fetch(req) {
      if (new URL(req.url).pathname === '/Sessions')
        return Response.redirect(new URL('/login', req.url))
      redirected = true
      return new Response('login')
    }
  })
  const origin = 'http://127.0.0.1:3228'
  const request = (from: string) =>
    new Request(origin + '/api/display', {
      method: 'POST',
      headers: { origin: from, 'content-type': 'application/json' },
      body: JSON.stringify({
        url: upstream.url.origin,
        token: 'example',
        device: ''
      })
    })
  try {
    const urls = [upstream.url.origin]
    expect(
      (await display(request('https://elsewhere.example'), dir, urls)).status
    ).toBe(403)
    const result = await display(request(origin), dir, urls)
    expect(result.status).toBe(400)
    expect(await result.text()).toContain('redirect')
    expect(redirected).toBe(false)
    expect(
      await (
        await display(new Request(origin + '/api/display'), dir, urls)
      ).json()
    ).toMatchObject({ configured: false })
  } finally {
    upstream.stop(true)
    await rm(dir, { recursive: true, force: true })
  }
})

test('a view-only display learns nothing about the server and changes nothing', async () => {
  const dir = await mkdtemp(tmpdir() + '/postarr-')
  const playing = (id: string, name: string) => ({
    Id: id,
    DeviceId: id,
    DeviceName: name
  })
  const fixture = Bun.serve({
    hostname: '127.0.0.1',
    port: 0,
    fetch: () =>
      Response.json([playing('tv1', 'Den'), playing('tv2', 'Living room')])
  })
  const origin = 'http://127.0.0.1:3228'
  const urls = [fixture.url.origin]
  const post = (body: object, viewOnly: boolean) =>
    display(
      new Request(origin + '/api/display', {
        method: 'POST',
        headers: { origin, 'content-type': 'application/json' },
        body: JSON.stringify(body)
      }),
      dir,
      urls,
      viewOnly
    )
  try {
    await post({ url: urls[0], token: 'demo-test-only', device: 'tv2' }, false)
    expect((await post({ disconnect: true }, true)).status).toBe(403)
    const shown = await display(
      new Request(origin + '/api/display'),
      dir,
      urls,
      true
    )
    expect(await shown.json()).toEqual({
      configured: true,
      url: '',
      urls: [],
      device: 'tv2',
      devices: [{ id: 'tv2', name: 'Living room' }],
      media: null,
      error: null
    })
  } finally {
    fixture.stop(true)
    await rm(dir, { recursive: true, force: true })
  }
})
