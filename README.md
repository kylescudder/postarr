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

Emby owns the library and playback state. The one local connection lives in `~/.config/postarr/connection.json`, outside the checkout. It contains the token in plaintext with owner-only file permissions (0600). Do not share the file or include it in logs. Disconnecting deletes the file. Revoke the key in Emby to invalidate it.

## Deployment

### Remote access on Forge

The Postarr Compose project joins the existing `udms_default` network without publishing a port. The `forge-udms` Cloudflare Tunnel sends `postarr.thescudders.org` to `http://postarr:3228`. The dedicated **Forge Postarr** Access application has a Kyle-only email policy and a 12-hour session. The container checks the signed Access assertion for this exact application before serving pages, assets or APIs. The health check verifies that a direct unsigned request receives HTTP 403.

Settings live in the ignored `.env.compose`, mode 0600. Do not commit it or print the rendered Compose file.

```dotenv
CF_ACCESS_AUD=<audience of the Forge Postarr Access application>
POSTARR_DB_OWNER_PASSWORD=<random>
POSTARR_DB_RUNTIME_PASSWORD=<random>
POSTARR_MIGRATE_DATABASE_URL=postgresql://postarr_owner:<owner password>@sortarr-db:5432/postarr
POSTARR_DATABASE_URL=postgresql://postarr_runtime:<runtime password>@sortarr-db:5432/postarr
POSTARR_BETTER_AUTH_SECRET=<stable random secret, at least 32 characters>
POSTARR_BREVO_API_KEY=<transactional Brevo API key>
POSTARR_AUTH_ALLOWED_EMAILS=<comma-separated allowlist>
```

The `postarr` database sits on the existing `sortarr-db` Postgres service with its own roles. `postarr_owner` runs migrations. `postarr_runtime` can only read and write rows. Create them once.

```sh
set -a; . ./.env.compose; set +a
docker exec -i -e POSTARR_DB_OWNER_PASSWORD -e POSTARR_DB_RUNTIME_PASSWORD \
  sortarr-db psql -U postgres -d postgres < deploy/create-database.sql
```

Create `~/.config/postarr` with mode 0700 if missing, then deploy. The one-shot `migrate` service must finish before the app starts. Every commit on `main` that passes the checks publishes `ghcr.io/kylescudder/postarr:main` and `sha-<commit>`. Deploying is a manual step on Forge, from `~/Developer/Repos/postarr`.

```sh
docker compose --env-file .env.compose pull
docker compose --env-file .env.compose up -d --wait postarr
docker compose --env-file .env.compose ps
```

To roll back, set `POSTARR_IMAGE_TAG=sha-<full commit>` in `.env.compose` and repeat these commands.

For the default Forge server the container sends Emby requests directly to `http://emby:8096` on the private network. Keep the cloudflared connector and Colima running.

### Raspberry Pi

The Pi has not been set up. It needs to pass both sign-ins, and the Cloudflare session lasts 12 hours, so an unattended display needs its own Access rule first.

## Connect Emby

1. Create a dedicated key named Postarr in the Emby dashboard under API Keys.
2. Keep the default Forge address selected even on a remote browser and enter the key. **Test and connect** reads sessions before storing the settings. The public Emby address is behind its own Cloudflare Access sign-in. An Emby token alone cannot get past that sign-in.
3. Start a film or episode. Open Settings and choose a playback device to follow a particular TV. By default any playing session wins over paused sessions. The display checks every five seconds and waits when the selected TV stops. Move the pointer or press a key to reveal settings and fullscreen controls.

Postarr requests sessions and primary artwork through the server. It never puts an API key in an image URL. A changed server requires a fresh token. Failed edits leave the previous connection intact.

## Runtime configuration

| Variable                 | Default                 | Purpose                                                                                             |
| ------------------------ | ----------------------- | --------------------------------------------------------------------------------------------------- |
| `EMBY_URL`               | `http://127.0.0.1:8096` | Trusted Emby base URL in addition to the public address. Use HTTPS for remote servers.              |
| `POSTARR_DIR`            | `~/.config/postarr`     | Private settings directory outside the web root                                                     |
| `APP_ORIGIN`             | none                    | Public origin. Requests for any other origin are refused. Must equal `BETTER_AUTH_URL`.             |
| `DATABASE_URL`           | none                    | Postgres URL for the runtime role                                                                   |
| `BETTER_AUTH_SECRET`     | none                    | Stable random secret of at least 32 characters                                                      |
| `BREVO_API_KEY`          | none                    | Sends sign-in emails                                                                                |
| `AUTH_EMAIL_FROM`        | none                    | Sender on a domain authenticated in Brevo                                                           |
| `AUTH_EMAIL_DAILY_LIMIT` | `40`                    | Most sign-in emails sent in a day                                                                   |
| `AUTH_ALLOWED_EMAILS`    | none                    | Addresses that may sign in, separated by commas                                                     |
| `PORT`                   | `3228`                  | Loopback port for the production server                                                             |
| `POSTARR_TUNNEL`         | off                     | Set to `1` by the Docker image to require Access on every request and listen on the Compose network |
| `CF_ACCESS_AUD`          | none                    | Required in tunnel mode. Identifies the Postarr Access application.                                 |
