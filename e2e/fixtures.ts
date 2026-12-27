import { expect, type APIRequestContext, type Page } from '@playwright/test'
import postgres from 'postgres'

// Ports are chosen by e2e/run.ts, so read them rather than assuming any.
// (e2e/run.ts refuses to start without them.)
// The app's origin, as the browser sees it (localhost: see e2e/run.ts).
export const origin = `http://localhost:${process.env.E2E_PORT}`
const send = async (
  request: APIRequestContext,
  data: object,
  endpoint: string
) => expect(await request.post(endpoint, { data })).toBeOK()

// The throwaway e2e database that bun run test:e2e created.
export async function withDatabase<T>(
  action: (sql: ReturnType<typeof postgres>) => Promise<T>
) {
  const url = process.env.E2E_DATABASE_URL
  if (!url) throw new Error('E2E_DATABASE_URL is set by bun run test:e2e.')
  const sql = postgres(url, {
    max: 1,
    connect_timeout: 2,
    onnotice: () => {}
  })
  try {
    return await action(sql)
  } finally {
    await sql.end()
  }
}

// The fake Brevo e2e/run.ts started, standing in for the sign-in mailbox.
const brevoControl = `http://127.0.0.1:${process.env.E2E_BREVO_PORT}/control`
export interface SentEmail {
  to: string
  subject: string
  text: string
  html: string
}
export const mail = {
  // Postarr sends the email before it answers the request, so once the page
  // has its answer the inbox is complete.
  inbox: async (request: APIRequestContext, to: string) =>
    (
      (await (await request.get(brevoControl, { params: { to } })).json()) as {
        messages: SentEmail[]
      }
    ).messages,
  // While failing, Brevo refuses every email with a server error.
  fail: (request: APIRequestContext, fail: boolean) =>
    send(request, { fail }, brevoControl)
}

// The email sign-in addresses for this project (see e2e/run.ts).
export function emailUsers(project: string) {
  const users = JSON.parse(process.env.E2E_EMAIL_USERS ?? '{}')[project]
  if (!users) throw new Error('E2E_EMAIL_USERS is set by bun run test:e2e.')
  return users as { member: string; invited: string; undelivered: string }
}

// The sign-in forms are rendered on the server and only take typing once
// React has hydrated them; hydration clears anything typed before. A slow
// browser (WebKit in CI) shows this, so wait for the page to finish loading
// its scripts and first requests before typing into a freshly loaded form.
export const formReady = (page: Page) => page.waitForLoadState('networkidle')
