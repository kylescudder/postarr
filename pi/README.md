# Raspberry Pi display

Turns a Raspberry Pi into an unattended Postarr screen: it starts by itself, full screen and in portrait, with no sign-in, panel or controls.

The browser opens `http://127.0.0.1:8765`. A small service there (`proxy.py`) fetches Postarr with the Pi's own Cloudflare Access service token, which can only view the display. The token stays in a root-only file and never enters the browser. If Postarr or the network is down, the screen says "Connecting to Postarr…" and keeps trying.

## Set up a Pi

1. Write **Raspberry Pi OS (64-bit)** with Raspberry Pi Imager. Set the hostname, user, Wi-Fi and an SSH public key you can use. The desktop must sign in automatically, which is the default.
2. In Cloudflare, create a service token and add it to the **Forge Postarr** application with a **Service Auth** policy. Set `POSTARR_CF_ACCESS_DISPLAY_CLIENT` to its client ID on Forge.
3. Copy this folder to the Pi with a `cloudflare.json` file holding `client_id` and `client_secret`, then run:

```sh
sudo ./install.sh cloudflare.json
rm cloudflare.json
sudo reboot
```

To update these files later, copy them again and run `sudo ./install.sh` with no argument.

## Look after it

- **Upside down:** change `transform 90` to `transform 270` in `/etc/postarr-display/kanshi`, then restart.
- **New version of Postarr:** the browser restarts at 04:30 every night to pick it up. To do it now, run `sudo systemctl start postarr-refresh`.
- **Stuck on "Connecting to Postarr…":** run `journalctl -u postarr-display`. `Postarr answered 302` means Cloudflare refused the token, and `403` means Postarr did.
- **Back to the normal desktop:** restore `/etc/lightdm/lightdm.conf.before-postarr` over `/etc/lightdm/lightdm.conf` and restart.
- **Lost or replaced Pi:** delete its token in Cloudflare and make a new one.
