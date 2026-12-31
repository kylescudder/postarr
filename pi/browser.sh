#!/bin/sh
# Keep Chromium's writes off the SD card. Reuse the same private, RAM-backed
# directory on nightly restarts. The OS clears it when the user logs out.
runtime="${XDG_RUNTIME_DIR:?}/postarr-browser"
umask 077
mkdir -p "$runtime" || exit 1
export XDG_CONFIG_HOME="$runtime/config" XDG_CACHE_HOME="$runtime/cache"

# Restarts the browser if it closes. The nightly timer closes it on purpose, to
# pick up a new version of Postarr.
while true; do
  /usr/bin/chromium --user-data-dir="$runtime/profile" \
    --kiosk --incognito --no-first-run --noerrdialogs \
    --disable-features=Translate --password-store=basic --ozone-platform=wayland \
    http://127.0.0.1:8765/ >/dev/null 2>&1
  sleep 3
done
