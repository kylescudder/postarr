#!/bin/sh
# Restarts the browser if it closes. The nightly timer closes it on purpose, to
# pick up a new version of Postarr.
while true; do
  /usr/bin/chromium --kiosk --incognito --no-first-run --noerrdialogs \
    --disable-features=Translate --password-store=basic --ozone-platform=wayland \
    http://127.0.0.1:8765/ >/dev/null 2>&1
  sleep 3
done
