#!/bin/sh
# The whole desktop session: one full-screen browser, with no panel or desktop.
. /usr/bin/setup_env
export WLR_DRM_FORCE_LIBLIFTOFF=1
exec /usr/bin/labwc -C /etc/postarr-display/labwc
