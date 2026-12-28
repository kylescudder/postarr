# Postarr

Postarr shows the film or TV episode currently playing in Emby on a portrait cinema display. Open [Postarr](https://postarr.thescudders.org) and sign in twice: first with Cloudflare Access, then with a Postarr account.

## Sign-in

Postarr uses Better Auth with a password, emailed code, emailed link or passkey. There is no open sign-up. An account is created the first time an address in `AUTH_ALLOWED_EMAILS` signs in by email. Members add a password, passkeys and a photo on **Profile**. Removing an address from the list ends its access on the next request.

Every page redirects to `/auth/sign-in` when signed out, and the display and poster APIs answer 401. `/api/health` returns only a status. Sessions last seven days and renew while in use.

Accounts, sessions and profile photos live in Postgres. The UI components are adapted from Better Auth UI. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Development

Use Bun 1.4.4 and Postgres. Copy `.env.example` to `.env`, fill in the blank values, then run `bun install --frozen-lockfile`, `bun run db:migrate` and `bun run dev`.

After changing a schema file run `bun run db:generate` and commit the new migration. Keep migrations additive.

## Checks

See [CONTRIBUTING.md](CONTRIBUTING.md). Run `bun run typecheck`, `bun run lint`, `bun run format:check`, `bun run test` and `bun run build`. The database tests need `TEST_DATABASE_URL` to name a disposable local Postgres server.

`bun run test:e2e` needs Homebrew Postgres and the browsers from `bunx playwright install chromium webkit`. It creates a throwaway database, members, Emby and Brevo, then runs the production build on desktop, phone, iPhone (WebKit) and 1080 × 1920 portrait screens. No real email is sent and no production data is used. The report is written to `state/e2e/playwright-report`.

## Storage

Emby owns the library and playback state. The one saved connection is `connection.json` in `POSTARR_DIR`, which on Forge is `$DOCKERDIR/appdata/postarr`. It contains the token in plaintext with owner-only file permissions (0600). Do not share the file or include it in logs. Disconnecting deletes the file. Revoke the key in Emby to invalidate it.

## Deployment

Postarr runs on Forge as part of the UDMS stack. The Compose service, host settings, database setup, update and rollback steps are in [docker-compose/udms/POSTARR.md](https://github.com/kylescudder/docker-compose/blob/master/udms/POSTARR.md).

Every commit on `main` that passes the checks publishes `ghcr.io/kylescudder/postarr:main` and `sha-<commit>`. GitHub never reaches Forge, so deploying is a manual step there.

The `forge-udms` Cloudflare Tunnel sends `postarr.thescudders.org` to `http://postarr:3228`. The dedicated **Forge Postarr** Access application has a Kyle-only email policy and a 12-hour session. The container checks the signed Access assertion for this exact application before serving pages, assets or APIs, and answers anything else with HTTP 403. It sends Emby requests to `http://emby:8096` on the private network.

### Raspberry Pi

Setup and upkeep are in [pi/README.md](pi/README.md).

An unattended display can't complete either sign-in, so it uses a Cloudflare Access service token instead. The **Forge Postarr** application admits that one token with a Service Auth policy, and `CF_ACCESS_DISPLAY_CLIENT` names its client ID.

The token is view only. The container lets it load the display page, `GET /api/display` and artwork, and answers anything else with 403, including settings, sign-in and profiles. The page shows no controls or account, and the response leaves out the Emby address and the other devices. Clear `CF_ACCESS_DISPLAY_CLIENT` or delete the token in Cloudflare to cut the display off.

## Connect Emby

1. Create a dedicated key named Postarr in the Emby dashboard under API Keys.
2. Keep the default Forge address selected even on a remote browser and enter the key. **Test and connect** reads sessions before storing the settings. The public Emby address is behind its own Cloudflare Access sign-in. An Emby token alone cannot get past that sign-in.
3. Start a film or episode. Open Settings and choose a playback device to follow a particular TV. By default any playing session wins over paused sessions. The display checks every five seconds and waits when the selected TV stops. Move the pointer or press a key to reveal settings and fullscreen controls.

Postarr requests sessions and primary artwork through the server. It never puts an API key in an image URL. A changed server requires a fresh token. Failed edits leave the previous connection intact.

## Runtime configuration

| Variable                   | Default                 | Purpose                                                                                             |
| -------------------------- | ----------------------- | --------------------------------------------------------------------------------------------------- |
| `EMBY_URL`                 | `http://127.0.0.1:8096` | Trusted Emby base URL in addition to the public address. Use HTTPS for remote servers.              |
| `POSTARR_DIR`              | `~/.config/postarr`     | Private settings directory outside the web root                                                     |
| `APP_ORIGIN`               | none                    | Public origin. Requests for any other origin are refused. Must equal `BETTER_AUTH_URL`.             |
| `DATABASE_URL`             | none                    | Postgres URL for the runtime role                                                                   |
| `BETTER_AUTH_SECRET`       | none                    | Stable random secret of at least 32 characters                                                      |
| `BREVO_API_KEY`            | none                    | Sends sign-in emails                                                                                |
| `AUTH_EMAIL_FROM`          | none                    | Sender on a domain authenticated in Brevo                                                           |
| `AUTH_EMAIL_DAILY_LIMIT`   | `40`                    | Most sign-in emails sent in a day                                                                   |
| `AUTH_ALLOWED_EMAILS`      | none                    | Addresses that may sign in, separated by commas                                                     |
| `PORT`                     | `3228`                  | Loopback port for the production server                                                             |
| `POSTARR_TUNNEL`           | off                     | Set to `1` by the Docker image to require Access on every request and listen on the Compose network |
| `CF_ACCESS_AUD`            | none                    | Required in tunnel mode. Identifies the Postarr Access application.                                 |
| `CF_ACCESS_DISPLAY_CLIENT` | none                    | Client ID of the one Access service token that may view the display. Not a secret.                  |
