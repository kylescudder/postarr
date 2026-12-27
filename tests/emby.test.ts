import { test, expect } from 'bun:test'
import { sessions } from '../server/emby'

test('a film session exposes playback and the screen, without account data', async () => {
  const emby = Bun.serve({
    port: 0,
    hostname: '127.0.0.1',
    fetch(req) {
      if (
        req.headers.get('X-Emby-Token') !== 'sample' ||
        new URL(req.url).pathname != '/Sessions' ||
        new URL(req.url).search
      )
        return new Response(null, { status: 401 })
      return Response.json([
        {
          Id: '123',
          DeviceId: 'box',
          DeviceName: 'TV',
          UserName: 'Private',
          NowPlayingItem: {
            Type: 'Movie',
            Id: '77',
            Name: 'The Crossing',
            RunTimeTicks: 72000000000
          },
          PlayState: { PositionTicks: 6000000000, IsPaused: true }
        }
      ])
    }
  })
  try {
    const result = await sessions({ url: emby.url.origin, token: 'sample' })
    expect(result[0]).toMatchObject({
      id: 'box',
      name: 'TV',
      media: {
        title: 'The Crossing',
        art: '77',
        duration: 7200,
        position: 600,
        paused: true
      }
    })
    expect(JSON.stringify(result)).not.toContain('Private')
  } finally {
    emby.stop(true)
  }
})
test('episodes use the series poster and ignore trailers and music', async () => {
  const emby = Bun.serve({
    port: 0,
    hostname: '127.0.0.1',
    fetch: () =>
      Response.json([
        {
          Id: 1,
          NowPlayingItem: {
            Type: 'Episode',
            Id: 99,
            Name: 'Pilot',
            SeriesId: 12,
            SeriesName: 'Frontier',
            ParentIndexNumber: 1,
            IndexNumber: 3
          }
        },
        {
          Id: 2,
          NowPlayingItem: { Type: 'Movie', ExtraType: 'Trailer', Id: 56 }
        },
        { Id: 3, NowPlayingItem: { Type: 'Audio', Id: 40 } }
      ])
  })
  try {
    const data = await sessions({ url: emby.url.origin, token: 'sample' })
    expect(data.map((x) => x.media)).toMatchObject([
      { title: 'Frontier', episode: 'S01E03 · Pilot', art: '12' },
      null,
      null
    ])
  } finally {
    emby.stop(true)
  }
})
