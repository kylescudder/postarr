import { lazy, Suspense, useEffect, useState, type FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Eye,
  EyeOff,
  KeyRound,
  Maximize,
  Minimize,
  Settings,
  LockKeyhole,
  ChevronDown,
  Server,
  Monitor,
  Plug,
  Pause,
  Play,
  X
} from 'lucide-react'
import type { Display } from '../server/display'
import { Poster } from './Poster'

import { useIsHydrated } from './components/auth/use-is-hydrated'
const Account = lazy(() =>
  import('./components/BetterAuthUserMenu').then((m) => ({
    default: m.BetterAuthUserMenu
  }))
)

async function read(body?: object, signal?: AbortSignal): Promise<Display> {
  const res = await fetch(
    '/api/display',
    body
      ? {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body)
        }
      : { signal }
  )
  if (res.status === 401) {
    window.location.replace('/auth/sign-in?redirectTo=%2F')
    throw new Error('Sign in to use Postarr.')
  }
  const result = await res.json()
  if (!res.ok) throw new Error(result.error)
  return result
}
function Connection({ data, close }: { data: Display; close: () => void }) {
  const cache = useQueryClient()
  const [url, setUrl] = useState(data.url)
  const [device, setDevice] = useState(data.device)
  const [hidden, hide] = useState(true)
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const keep = data.configured && url === data.url
  async function update(body: object) {
    setBusy(true)
    setProblem('')
    try {
      await cache.cancelQueries({ queryKey: ['display'] })
      const next = await read(body)
      await cache.cancelQueries({ queryKey: ['display'] })
      cache.setQueryData(['display'], next)
      close()
    } catch (e) {
      setProblem(
        e instanceof Error ? e.message : 'Could not save the connection.'
      )
    } finally {
      setBusy(false)
    }
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    void update({
      url,
      device,
      token: new FormData(e.currentTarget).get('token')
    })
  }
  return (
    <form onSubmit={submit}>
      <div className='service'>
        <span className='diamond'>
          <i />
        </span>{' '}
        Emby
      </div>
      <h1>{data.configured ? 'Display settings' : 'Connect to Emby'}</h1>
      <p>
        {data.configured
          ? 'Choose which device this display follows.'
          : 'Show the poster and progress of the film or TV episode playing on your screen.'}
      </p>
      <label htmlFor='server'>Emby server</label>
      <div className='control'>
        <Server />
        <select
          id='server'
          value={url}
          onChange={(e) => {
            setUrl(e.target.value)
            setDevice('')
            setProblem('')
          }}
        >
          {data.urls.map((u) => (
            <option key={u}>{u}</option>
          ))}
        </select>
        <ChevronDown />
      </div>
      <label htmlFor='token'>API token</label>
      <div className='control'>
        <KeyRound />
        <input
          key={url}
          id='token'
          name='token'
          type={hidden ? 'password' : 'text'}
          required={!keep}
          autoComplete='off'
          spellCheck='false'
          placeholder={
            keep
              ? 'Leave blank to keep saved token'
              : 'Enter your Emby API token'
          }
        />
        <button
          type='button'
          aria-label={hidden ? 'Show token' : 'Hide token'}
          onClick={() => hide(!hidden)}
        >
          {hidden ? <Eye /> : <EyeOff />}
        </button>
      </div>
      {!data.configured && (
        <small>In Emby, go to Dashboard → API Keys → New API Key.</small>
      )}
      {data.configured && (
        <>
          <label htmlFor='device'>Playback device</label>
          <div className='control'>
            <Monitor />
            <select
              id='device'
              value={device}
              onChange={(e) => setDevice(e.target.value)}
            >
              <option value=''>Any playing device</option>
              {device && !data.devices.some((d) => d.id === device) && (
                <option value={device}>Saved device (offline)</option>
              )}
              {keep &&
                data.devices.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
            </select>
            <ChevronDown />
          </div>
        </>
      )}
      {problem && <p role='alert'>{problem}</p>}
      <button className='primary' disabled={busy}>
        <Plug />
        {busy
          ? 'Checking Emby…'
          : data.configured
            ? 'Test and save'
            : 'Test and connect'}
      </button>
      {data.configured ? (
        <button
          type='button'
          className='disconnect'
          disabled={busy}
          onClick={() =>
            confirm ? void update({ disconnect: true }) : setConfirm(true)
          }
        >
          {confirm ? 'Confirm disconnect and remove token' : 'Disconnect Emby'}
        </button>
      ) : (
        <div className='privacy'>
          <LockKeyhole />
          Token stored only on this server
        </div>
      )}
    </form>
  )
}
function clock(seconds: number) {
  return [
    Math.floor(seconds / 3600),
    Math.floor((seconds % 3600) / 60),
    seconds % 60
  ]
    .slice(seconds >= 3600 ? 0 : 1)
    .map((n, i) => (i ? String(n).padStart(2, '0') : n))
    .join(':')
}
function Artwork({ art, title }: { art: string; title: string }) {
  const [broken, fail] = useState(false)
  return broken ? (
    <Poster />
  ) : (
    <img
      className='poster'
      alt={title + ' poster'}
      src={'/api/poster/' + encodeURIComponent(art)}
      onError={() => fail(true)}
    />
  )
}
function Screening({ media }: { media: NonNullable<Display['media']> }) {
  const time = Math.min(media.position, media.duration)
  return (
    <section className='screen'>
      <Artwork art={media.art} title={media.title} key={media.art} />
      <div className='credits'>
        <div className='playing'>
          {media.paused ? <Pause /> : <Play />}
          {media.paused ? 'Paused' : 'Now showing'}
        </div>
        <h1>{media.title}</h1>
        <p>{media.episode || media.year}</p>
        {media.duration > 0 && (
          <div className='progress'>
            <progress
              value={time}
              max={media.duration}
              aria-label='Playback position'
            />
            <div>
              <span>{clock(time)}</span>
              <span>{clock(media.duration - time)} left</span>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}

// viewOnly is an unattended display: the same screen without any controls.
export function Postarr({ viewOnly = false }: { viewOnly?: boolean }) {
  const hydrated = useIsHydrated()
  const { data, isError } = useQuery({
    queryKey: ['display'],
    enabled: hydrated,
    queryFn: ({ signal }) => read(undefined, signal),
    refetchInterval: (query) =>
      query.state.data?.configured === false ? 60000 : 5000,
    refetchIntervalInBackground: true
  })
  const [editing, edit] = useState(false)
  const [full, fullscreen] = useState(false)
  const [awake, wake] = useState(true)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    function reveal() {
      wake(true)
      clearTimeout(timer)
      timer = setTimeout(() => wake(false), 4000)
    }
    function change() {
      fullscreen(!!document.fullscreenElement)
    }
    function keys(e: KeyboardEvent) {
      reveal()
      if (e.key === 'Escape') edit(false)
    }
    reveal()
    window.addEventListener('pointermove', reveal)
    window.addEventListener('pointerdown', reveal)
    window.addEventListener('keydown', keys)
    document.addEventListener('fullscreenchange', change)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('pointermove', reveal)
      window.removeEventListener('pointerdown', reveal)
      window.removeEventListener('keydown', keys)
      document.removeEventListener('fullscreenchange', change)
    }
  }, [])
  const setup = !viewOnly && (!data?.configured || editing)
  const offline = isError || data?.error
  return (
    <main className={viewOnly || (!setup && !awake && !offline) ? 'quiet' : ''}>
      <header>
        <div className='logo'>
          <img width='34' height='34' src='/mark.svg' alt='' />
          Postarr
        </div>
        {!viewOnly && (
          <nav>
            {data?.configured && (
              <button
                title={editing ? 'Close settings' : 'Settings'}
                onClick={() => edit(!editing)}
              >
                {editing ? <X /> : <Settings />}
              </button>
            )}
            {hydrated && document.fullscreenEnabled && (
              <button
                title={full ? 'Exit full screen' : 'Full screen'}
                onClick={() =>
                  void (full
                    ? document.exitFullscreen()
                    : document.documentElement.requestFullscreen())
                }
              >
                {full ? <Minimize /> : <Maximize />}
              </button>
            )}
            <Suspense fallback={null}>
              <Account />
            </Suspense>
          </nav>
        )}
      </header>
      {!data ? (
        <p role='status'>
          {isError ? 'Cannot reach Postarr. Retrying…' : 'Opening Postarr…'}
        </p>
      ) : setup ? (
        <section className='setup'>
          <Poster />
          <Connection
            key={String(data.configured)}
            data={data}
            close={() => edit(false)}
          />
        </section>
      ) : !offline && data.media ? (
        <Screening media={data.media} />
      ) : (
        <section className='idle'>
          <Poster />
          <h1>
            {offline
              ? 'Connection interrupted'
              : data.configured
                ? 'Waiting for playback'
                : 'Emby is not connected'}
          </h1>
          <p>
            {offline
              ? data.error || 'Postarr is offline. Retrying…'
              : !data.configured
                ? 'Sign in to Postarr on a phone or computer to connect it.'
                : 'Start a film or episode on ' +
                  (data.devices.find((d) => d.id === data.device)?.name ||
                    (data.device ? 'your selected device' : 'Emby')) +
                  '.'}
          </p>
          {!viewOnly && (
            <button onClick={() => edit(true)}>
              <Settings />
              Display settings
            </button>
          )}
        </section>
      )}
    </main>
  )
}
