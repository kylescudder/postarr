import { expect, test, type APIRequestContext } from '@playwright/test'

// The unattended display: identified by the Access gate, with no member signed
// in. The gate itself is covered by tests/access.test.ts, so this sends the
// header the gate would add.
test.use({ storageState: { cookies: [], origins: [] }, trace: 'off' })

test('the display device shows playback with no controls and no account', async ({
  page,
  browser,
  request
}, info) => {
  const failures: string[] = []
  page.on('pageerror', (e) => failures.push(e.message))
  await page.route('**/*', (route) =>
    route.continue({
      headers: {
        ...route.request().headers(),
        'x-postarr-display': process.env.POSTARR_DISPLAY_KEY!
      }
    })
  )
  const member = await browser.newContext({
    storageState: 'state/e2e/auth.json'
  })
  const settings = (data: object) => save(member.request, data)
  try {
    await request.get(process.env.EMBY_URL + '/reset')
    await settings({ disconnect: true })
    await page.goto('/')
    await expect(page.getByText('Emby is not connected')).toBeVisible()
    await expect(page.getByLabel('API token')).toHaveCount(0)

    await settings({
      url: process.env.EMBY_URL,
      token: 'test-fixture',
      device: 'tv1'
    })
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Moonrise' })).toBeVisible()
    await expect(page.getByText('1:00:00 left')).toBeVisible()
    await page.mouse.move(50, 50)
    await expect(page.locator('header')).toHaveCSS('opacity', '0')
    await expect(page.locator('main')).toHaveCSS('cursor', 'none')
    await expect(page.getByRole('button')).toHaveCount(0)
    await page.screenshot({ path: info.outputPath('view-only.png') })

    await request.get(process.env.EMBY_URL + '/idle')
    await expect(page.getByText('Waiting for playback')).toBeVisible({
      timeout: 8000
    })
    await expect(
      page.getByText('episode on your selected device.')
    ).toBeVisible()
    await expect(page.getByRole('button')).toHaveCount(0)

    await page.goto('/profile')
    await expect(page).toHaveURL('/')
  } finally {
    await settings({ disconnect: true })
    await member.close()
  }
  expect(failures).toEqual([])
})

test('claiming to be a display without the key is refused', async ({
  request
}) => {
  const headers = { 'x-postarr-display': 'guess' }
  expect((await request.get('/api/display', { headers })).status()).toBe(401)
  const key = { 'x-postarr-display': process.env.POSTARR_DISPLAY_KEY! }
  expect((await request.get('/api/display', { headers: key })).status()).toBe(
    200
  )
  expect((await request.get('/api/profile', { headers: key })).status()).toBe(
    401
  )
  const change = await request.post('/api/display', {
    headers: { ...key, origin: process.env.APP_ORIGIN! },
    data: { disconnect: true }
  })
  expect(change.status()).toBe(401)
})

async function save(request: APIRequestContext, data: object) {
  const response = await request.post(process.env.APP_ORIGIN + '/api/display', {
    data,
    headers: { origin: process.env.APP_ORIGIN! }
  })
  expect(response.ok()).toBe(true)
}
