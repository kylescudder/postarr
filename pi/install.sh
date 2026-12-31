#!/bin/bash
# Sets up a Raspberry Pi as a Postarr display. Run as root, from this folder:
#   sudo ./install.sh <path to cloudflare.json>
# The JSON file holds client_id and client_secret. Leave it out when updating.
set -euo pipefail
cd "$(dirname "$0")"

DEBIAN_FRONTEND=noninteractive apt-get install -y -q chromium </dev/null

install -d -m 755 /usr/local/lib/postarr-display /etc/postarr-display/labwc
install -m 755 proxy.py session.sh browser.sh /usr/local/lib/postarr-display/
# Rotation can be changed without a password. It only affects the screen.
install -m 644 -o "${SUDO_USER:-root}" kanshi /etc/postarr-display/kanshi
install -m 644 labwc/autostart labwc/rc.xml /etc/postarr-display/labwc/
if [ $# -gt 0 ]; then
  install -m 600 "$1" /etc/postarr-display/cloudflare.json
fi
install -m 644 postarr.desktop /usr/share/wayland-sessions/postarr.desktop
install -m 644 postarr-display.service postarr-refresh.service \
  postarr-refresh.timer /etc/systemd/system/

# Start the display instead of the desktop.
[ -f /etc/lightdm/lightdm.conf.before-postarr ] ||
  cp -p /etc/lightdm/lightdm.conf /etc/lightdm/lightdm.conf.before-postarr
sed -i 's/^autologin-session=.*/autologin-session=postarr/' /etc/lightdm/lightdm.conf
grep -q '^autologin-session=postarr$' /etc/lightdm/lightdm.conf

systemctl daemon-reload
systemctl enable --now postarr-display.service postarr-refresh.timer
systemctl restart postarr-display.service
echo "Installed. Restart the Pi to start the display."
