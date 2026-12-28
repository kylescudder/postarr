import '@tanstack/react-start/server-only'
import { db } from './db'
import { readEnv } from './env'
import { createPostarrAuth } from './auth-factory'
import { sendLinkEmail, sendLoginEmail } from './auth-email'
import { isVerifiedMember } from './auth-policy'
import { isDisplayDevice } from '../../server/display-device'

let instance: ReturnType<typeof createPostarrAuth> | undefined

export function getBetterAuth() {
  if (instance) return instance
  const env = readEnv()
  const mail = {
    apiUrl: env.BREVO_API_URL,
    apiKey: env.BREVO_API_KEY,
    from: env.AUTH_EMAIL_FROM
  }
  instance = createPostarrAuth(
    db,
    {
      baseURL: env.BETTER_AUTH_URL,
      secret: env.BETTER_AUTH_SECRET,
      allowedEmails: env.AUTH_ALLOWED_EMAILS,
      dailyEmailLimit: env.AUTH_EMAIL_DAILY_LIMIT
    },
    (email, otp) => sendLoginEmail(mail, env.BETTER_AUTH_URL, email, otp),
    (email, kind, url) =>
      sendLinkEmail(mail, env.BETTER_AUTH_URL, email, kind, url)
  )
  return instance
}

// The signed-in member for this request, or null. The session's email must be
// verified and still allowlisted, so removing an address revokes access at once.
export async function getMember(headers: Headers) {
  const session = await getBetterAuth().api.getSession({ headers })
  return isVerifiedMember(session?.user, readEnv().AUTH_ALLOWED_EMAILS)
    ? session!.user
    : null
}

// The display and its artwork are also open to the display device, view only.
export async function displayResponse(
  request: Request,
  handle: (viewOnly: boolean) => Promise<Response>
) {
  if (isDisplayDevice(request.headers)) return handle(true)
  return protectedResponse(request, () => handle(false))
}

export async function protectedResponse(
  request: Request,
  handle: () => Promise<Response>
) {
  if (!(await getMember(request.headers)))
    return Response.json(
      { error: 'Sign in to use Postarr.' },
      { status: 401, headers: { 'Cache-Control': 'no-store' } }
    )
  return handle()
}
