import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const dir = await mkdtemp(join(tmpdir(), 'marquee-test-'))
const port = Bun.serve({
  hostname: '127.0.0.1',
  port: 0,
  fetch: () => new Response()
})
const env = { ...process.env, PORT: String(port.port), MARQUEE_DIR: dir }
port.stop(true)
let idle = false
const mock = Bun.serve({
  hostname: '127.0.0.1',
  port: 0,
  fetch(req) {
    const url = new URL(req.url)
    if (url.pathname === '/idle') {
      idle = true
      return new Response()
    }
    if (url.pathname === '/reset') {
      idle = false
      return new Response()
    }
    if (req.headers.get('X-Emby-Token') !== 'test-fixture')
      return new Response(null, { status: 401 })
    if (
      url.pathname === '/Items/12/Images/Primary' ||
      url.pathname === '/Items/90/Images/Primary'
    )
      return new Response(Bun.file(join(dir, 'poster.png')))
    if (url.pathname !== '/Sessions' || url.search)
      return new Response(null, { status: 404 })
    if (idle) return Response.json([])
    return Response.json([
      {
        Id: 'first',
        DeviceId: 'tv1',
        DeviceName: 'Den',
        NowPlayingItem: {
          Name: 'Moonrise',
          Type: 'Movie',
          Id: '90',
          RunTimeTicks: 54000000000,
          ProductionYear: 2026
        },
        PlayState: { PositionTicks: 18000000000 }
      },
      {
        Id: 'second',
        DeviceId: 'tv2',
        DeviceName: 'Living room',
        NowPlayingItem: {
          Name: 'Nightfall',
          Type: 'Episode',
          Id: '24',
          SeriesName: 'Moonrise',
          SeriesId: '12',
          ParentIndexNumber: 2,
          IndexNumber: 5,
          RunTimeTicks: 27000000000
        },
        PlayState: { IsPaused: true, PositionTicks: 9000000000 }
      }
    ])
  }
})
async function run(cmd: string[]) {
  return Bun.spawn(cmd, {
    env: { ...env, EMBY_URL: mock.url.origin },
    stdout: 'inherit',
    stderr: 'inherit'
  }).exited
}
try {
  process.exitCode =
    (await run(['bun', 'run', 'build'])) ||
    (await run(['bunx', 'playwright', 'test', ...process.argv.slice(2)]))
} finally {
  mock.stop(true)
  await rm(dir, { recursive: true, force: true })
}
