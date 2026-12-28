export const displayHeader = 'x-postarr-display'

// True when the Access gate has identified this request as the display device.
// The key is random for each server start and never leaves the server, so a
// browser can't claim to be a display by sending the header itself.
export function isDisplayDevice(headers: Headers) {
  const key = process.env.POSTARR_DISPLAY_KEY
  return !!key && headers.get(displayHeader) === key
}
