import { mkdir, rename, readFile, writeFile, unlink } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { z } from 'zod'
import { ConnectionError, emby, sessions } from './emby'

const settings = z.object({
  url: z.string().url(),
  token: z
    .string()
    .trim()
    .max(512)
    .regex(/^[!-~]*$/),
  device: z.string().max(512)
})
type Settings = z.infer<typeof settings>
const folder = () =>
  process.env.POSTARR_DIR || join(homedir(), '.config', 'postarr')
const servers = () => [
  ...new Set([
    process.env.EMBY_URL?.replace(/\/+$/, '') || 'http://127.0.0.1:8096',
    'https://emby.thescudders.org'
  ])
]
const file = (dir: string) => join(dir, 'connection.json')
async function load(dir: string, urls: string[]) {
  try {
    const saved = settings.parse(JSON.parse(await readFile(file(dir), 'utf8')))
    if (!urls.includes(saved.url)) return null
    return saved
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw new ConnectionError(
      'Could not read local settings. Check file permissions.'
    )
  }
}
async function save(dir: string, config: Settings) {
  await mkdir(dir, { recursive: true, mode: 0o700 })
  const temp = join(dir, crypto.randomUUID())
  await writeFile(temp, JSON.stringify(config), { mode: 0o600, flag: 'wx' })
  await rename(temp, file(dir))
}
export function local(request: Request) {
  const url = new URL(request.url)
  const origin = request.headers.get('origin')
  return (
    (url.origin === process.env.APP_ORIGIN ||
      ['localhost', '127.0.0.1'].includes(url.hostname)) &&
    (!origin || origin === url.origin) &&
    !['cross-site', 'same-site'].includes(
      request.headers.get('sec-fetch-site') ?? ''
    )
  )
}
const json = (value: unknown, status = 200) =>
  Response.json(value, { status, headers: { 'Cache-Control': 'no-store' } })
const message = (error: unknown) =>
  error instanceof ConnectionError
    ? error.message
    : 'Could not update local settings.'
type Device = Awaited<ReturnType<typeof sessions>>[number]
export type Display = {
  configured: boolean
  urls: string[]
  url: string
  device: string
  devices: { id: string; name: string }[]
  media: Device['media']
  error: string | null
}
export async function display(
  request: Request,
  dir = folder(),
  urls = servers(),
  viewOnly = false
) {
  if (!local(request)) return json({ error: 'Use the Postarr app.' }, 403)
  const edit = request.method === 'POST'
  if (edit && viewOnly)
    return json({ error: 'This display is view only.' }, 403)
  if (
    edit &&
    (!request.headers.get('origin') ||
      request.headers.get('content-type') !== 'application/json')
  )
    return json({ error: 'Use the settings form.' }, 403)
  try {
    const current = await load(dir, urls)
    let config = current
    if (edit) {
      const body = await request.json().catch(() => null)
      if (body?.disconnect === true) {
        await unlink(file(dir)).catch((error) => {
          if (error.code !== 'ENOENT') throw error
        })
        config = null
      } else {
        const parsed = settings.safeParse(body)
        if (!parsed.success || !urls.includes(parsed.data.url))
          throw new ConnectionError('Check the server and token.')
        const token =
          parsed.data.token ||
          (current?.url === parsed.data.url && current.token)
        if (!token)
          throw new ConnectionError('Enter an API token for this server.')
        config = { ...parsed.data, token }
      }
    }
    const result: Display = {
      configured: !!config,
      url: config?.url || urls[0],
      urls,
      device: config?.device || '',
      devices: [],
      media: null,
      error: null
    }
    if (config) {
      try {
        const all = await sessions(config)
        const unique = new Map(all.map(({ id, name }) => [id, name]))
        result.devices = Array.from(unique, ([id, name]) => ({ id, name }))
        const eligible = all.filter(
          (s) => s.media && (!config.device || s.id === config.device)
        )
        result.media =
          (eligible.find((s) => !s.media?.paused) || eligible[0])?.media ?? null
        if (edit) await save(dir, config)
      } catch (error) {
        if (edit) throw error
        result.error = message(error)
      }
    }
    // A display device needs the name of the screen it follows, not the server
    // address or the other devices.
    if (viewOnly) {
      result.url = ''
      result.urls = []
      result.devices = result.devices.filter((d) => d.id === result.device)
    }
    return json(result)
  } catch (error) {
    return json({ error: message(error) }, 400)
  }
}
export async function poster(request: Request, id: string) {
  if (!local(request) || !/^[a-z0-9-]{1,64}$/i.test(id))
    return new Response(null, { status: 404 })
  try {
    const config = await load(folder(), servers())
    if (config) {
      const image = await emby(
        config,
        '/Items/' + id + '/Images/Primary?maxWidth=1080&quality=90'
      )
      const type = image.headers.get('content-type')?.split(';')[0] || ''
      if (['image/jpeg', 'image/png', 'image/webp'].includes(type))
        return new Response(image.body, {
          headers: {
            'content-type': type,
            'cache-control': 'private, no-store',
            'x-content-type-options': 'nosniff'
          }
        })
    }
  } catch {
    /* A title still works without its artwork. */
  }
  return new Response(null, { status: 404 })
}
