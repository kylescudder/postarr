import { z } from 'zod'

export class ConnectionError extends Error {}
export type Credentials = { url: string; token: string }
const id = z.union([z.string(), z.number()]).transform(String)
const item = z.object({
  Id: id,
  Name: z.string().nullish(),
  Type: z.string().nullish(),
  ExtraType: z.string().nullish(),
  SeriesId: id.nullish(),
  SeriesName: z.string().nullish(),
  ParentIndexNumber: z.number().nullish(),
  IndexNumber: z.number().nullish(),
  RunTimeTicks: z.number().nullish(),
  ProductionYear: z.number().nullish()
})
const list = z.array(
  z.object({
    Id: id,
    DeviceId: id.nullish(),
    DeviceName: z.string().nullish(),
    Client: z.string().nullish(),
    NowPlayingItem: item.nullish(),
    PlayState: z
      .object({
        PositionTicks: z.number().nullish(),
        IsPaused: z.boolean().nullish()
      })
      .nullish()
  })
)
export async function emby({ url, token }: Credentials, path: string) {
  // The container and the Forge desktop share one settings file. Only the
  // local Emby endpoint has a different address inside the UDMS network.
  const base =
    process.env.POSTARR_TUNNEL === '1' && url === 'http://127.0.0.1:8096'
      ? 'http://emby:8096'
      : url
  const response = await fetch(base + path, {
    headers: { 'X-Emby-Token': token },
    redirect: 'manual',
    signal: AbortSignal.timeout(7000)
  }).catch(() => {
    throw new ConnectionError(
      'Could not reach Emby. Check the server address and network.'
    )
  })
  if (
    (response.status >= 300 && response.status < 400) ||
    response.headers.get('content-type')?.includes('text/html')
  )
    throw new ConnectionError(
      'A sign-in page or redirect blocked Emby. Try the local server on Forge.'
    )
  if ([401, 403].includes(response.status))
    throw new ConnectionError(
      'Emby rejected the API token. Check the token and try again.'
    )
  if (!response.ok)
    throw new ConnectionError(
      'Emby returned HTTP ' + response.status + '. Try again later.'
    )
  return response
}

const seconds = (ticks?: number | null) =>
  Math.max(0, Math.floor((ticks ?? 0) / 10_000_000))
export async function sessions(credentials: Credentials) {
  const response = await emby(credentials, '/Sessions')
  const parsed = list.safeParse(await response.json().catch(() => null))
  if (!parsed.success)
    throw new ConnectionError(
      'Unexpected session data. Check that this is an Emby server.'
    )
  return parsed.data.map((s) => {
    const m = s.NowPlayingItem
    const episode = m?.Type === 'Episode'
    const label = (prefix: string, n?: number | null) =>
      n == null ? '' : prefix + String(n).padStart(2, '0')
    return {
      id: s.DeviceId || s.Id,
      name: s.DeviceName || s.Client || 'Unknown device',
      media:
        m && !m.ExtraType && (m.Type === 'Movie' || episode)
          ? {
              title: (episode && m.SeriesName) || m.Name || 'Untitled',
              year: m.ProductionYear,
              art: (episode && m.SeriesId) || m.Id,
              episode: episode
                ? [
                    label('S', m.ParentIndexNumber) + label('E', m.IndexNumber),
                    m.SeriesName && m.Name
                  ]
                    .filter(Boolean)
                    .join(' · ')
                : null,
              duration: seconds(m.RunTimeTicks),
              position: seconds(s.PlayState?.PositionTicks),
              paused: !!s.PlayState?.IsPaused
            }
          : null
    }
  })
}
