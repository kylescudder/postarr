import { Poster } from '../Poster'
import { getRouteApi, Navigate } from '@tanstack/react-router'
import { Auth } from '@/components/auth/auth'
import { useIsHydrated } from '@/components/auth/use-is-hydrated'
import { BetterAuthUIProvider } from '@/components/BetterAuthUIProvider'

const routeApi = getRouteApi('/auth/$path')

export function AuthPage() {
  const { path } = routeApi.useParams()
  const hydrated = useIsHydrated()
  // Accounts are never self-registered; allowlisted members start with an
  // email code or magic link.
  if (path === 'sign-up')
    return <Navigate to='/auth/$path' params={{ path: 'sign-in' }} replace />
  return (
    <main className='login-shell'>
      <div className='login-brand'>
        <img width='34' height='34' src='/mark.svg' alt='' />
        Postarr
      </div>
      <section className='login-layout'>
        <Poster />
        <BetterAuthUIProvider>
          {/* Prevent a plain HTML form submission before hydration. */}
          <fieldset disabled={!hydrated} className='m-0 min-w-0 border-0 p-0'>
            <Auth path={path} className='w-full text-left' />
          </fieldset>
        </BetterAuthUIProvider>
      </section>
    </main>
  )
}
