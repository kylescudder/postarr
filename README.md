# Marquee

Marquee shows the film or TV episode currently playing in Emby on a portrait cinema display. The local settings page and display share **http://127.0.0.1:3228** on Forge.

## Development

Use Bun 1.4.4. Run `bun install --frozen-lockfile` and `bun run dev`. The default server is Forge’s local Emby instance. No environment file is needed.

## Checks

See [CONTRIBUTING.md](CONTRIBUTING.md). Run `bun run typecheck`, `bun run lint`, `bun run format:check`, `bun run test` and `bun run build`. Install Chromium with `bunx playwright install chromium` and run `bun run test:e2e`. Playwright launches the production app using a temporary settings directory and a disposable Emby fixture.

## Storage

Emby owns the library and playback state. The one local connection lives in `~/.config/marquee/connection.json`, outside the checkout. It contains the token in plaintext with owner-only file permissions (0600). Do not share the file or include it in logs. Disconnecting deletes the file. Revoke the key in Emby to invalidate it.

## Deployment

Run `bun run build` and `bun run start` on Forge. The server binds to loopback. Anyone with access to the local site can change its settings and view playback. Keep it private. Do not expose it through a public proxy.

For a Pi kiosk, use an SSH connection from the Pi to Forge with local port forwarding, once SSH access is configured. For example, `ssh -NT -o ExitOnForwardFailure=yes -L 127.0.0.1:3228:127.0.0.1:3228 user@forge.local` gives the Pi access at the same loopback URL. Replace the login with your Forge account. Only use this on a trusted Pi since it also grants access to settings.

## Connect Emby

1. Create a dedicated key named Marquee in the Emby dashboard under API Keys.
2. On Forge, keep the local server selected and enter the key. **Test and connect** reads sessions before storing the settings. The public address is behind Cloudflare Access. An Emby token alone cannot get past that sign-in.
3. Start a film or episode. Open Settings and choose a playback device to follow a particular TV. By default any playing session wins over paused sessions. The display checks every five seconds and waits when the selected TV stops. Move the pointer or press a key to reveal settings and fullscreen controls.

Marquee requests sessions and primary artwork through the server. It never puts an API key in an image URL. A changed server requires a fresh token. Failed edits leave the previous connection intact.

## Runtime configuration

| Variable      | Default                 | Purpose                                                                                |
| ------------- | ----------------------- | -------------------------------------------------------------------------------------- |
| `EMBY_URL`    | `http://127.0.0.1:8096` | Trusted Emby base URL in addition to the public address. Use HTTPS for remote servers. |
| `MARQUEE_DIR` | `~/.config/marquee`     | Private settings directory outside the web root                                        |
| `PORT`        | `3228`                  | Loopback port for the production server                                                |
