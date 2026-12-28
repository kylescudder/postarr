import { createRootRoute, redirect } from '@tanstack/react-router'
import { getViewer } from '@/lib/viewer'
import styles from '@/styles.css?url'
import { NotFound } from '../views/NotFound'
import { RootComponent, RootDocument } from '../views/RootLayout'

export const Route = createRootRoute({
  // Guard every application page before SSR and client navigation, including
  // Profile and unknown URLs. Authentication and recovery must stay reachable.
  beforeLoad: async ({ location }) => {
    if (location.pathname.startsWith('/auth/')) return { viewOnly: false }
    const viewer = await getViewer()
    if (!viewer) {
      throw redirect({
        statusCode: 302,
        href:
          '/auth/sign-in?redirectTo=' +
          encodeURIComponent(location.pathname + location.searchStr)
      })
    }
    if (viewer.viewOnly && location.pathname !== '/')
      throw redirect({ statusCode: 302, href: '/' })
    return { viewOnly: viewer.viewOnly }
  },
  head: () => ({
    meta: [
      { charSet: 'UTF-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1.0' },
      { name: 'theme-color', content: '#0b0e14' },
      { title: 'Postarr · Now showing' }
    ],
    links: [
      { rel: 'stylesheet', href: styles },
      { rel: 'icon', href: '/mark.svg' }
    ]
  }),
  component: RootComponent,
  shellComponent: RootDocument,
  notFoundComponent: NotFound
})
