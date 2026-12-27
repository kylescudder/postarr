import { expect, test } from '@playwright/test'
import { join } from 'node:path'

test('connect Emby, follow one screen across reloads, then disconnect', async ({
  page,
  request
}, info) => {
  const failures: string[] = []
  page.on('pageerror', (e) => failures.push(e.message))
  const capture = async (name: string) => {
    await page.evaluate(() => document.fonts.ready.then(() => true))
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth
      )
    ).toBe(true)
    const path = info.outputPath(name + '.png')
    await page.screenshot({ path, fullPage: true })
    await info.attach(name, { path, contentType: 'image/png' })
  }
  // This illustration is only served by the disposable Emby fixture.
  await page.setContent(
    `<svg width="480" height="720" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#13192c"/><stop offset="1" stop-color="#d08062"/></linearGradient></defs><rect width="480" height="720" fill="url(#sky)"/><circle cx="240" cy="300" r="140" fill="#ffdfac"/><path d="M0 400 89 305 170 350 290 243 480 393V720H0Z" fill="#673c51"/><path d="M0 416 140 351 267 410 400 332 480 360V720H0Z" fill="#34283f"/><path d="M0 442 120 390 315 450 480 395V720H0Z" fill="#141a2e"/><text text-anchor="middle" x="240" y="549" fill="#ffdfac" font-family="serif" font-size="53" letter-spacing="4">MOONRISE</text></svg>`
  )
  await page.locator('svg').screenshot({
    path: join(process.env.MARQUEE_DIR!, 'poster.png'),
    // One pixel per CSS pixel, so a phone's 3x screen gives the same file.
    scale: 'css'
  })
  await request.get(process.env.EMBY_URL + '/reset')
  await request.post('/api/display', {
    data: { disconnect: true },
    headers: { origin: String(info.project.use.baseURL) }
  })
  await page.goto('/')
  await expect(
    page.getByRole('heading', { name: 'Connect to Emby' })
  ).toBeVisible()
  await capture('setup')
  const token = page.getByLabel('API token', { exact: true })
  await token.fill('invalid')
  await page.getByText('Test and connect').click()
  await expect(page.getByRole('alert')).toContainText('rejected')
  await token.fill('test-fixture')
  await page.getByText('Test and connect').click()
  await expect(page.getByRole('heading', { name: 'Moonrise' })).toBeVisible()
  await expect(page.getByText('1:00:00 left')).toBeVisible()
  await page.getByTitle('Settings', { exact: true }).click()
  await expect(token).toHaveValue('')
  await page
    .getByLabel('Playback device')
    .selectOption({ label: 'Living room' })
  await page.getByText('Test and save').click()
  await expect(page.getByText('Paused')).toBeVisible()
  await page.reload()
  await expect(page.getByText('S02E05 · Nightfall')).toBeVisible()
  await expect(page.getByText('30:00 left')).toBeVisible()
  await expect(page.getByAltText('Moonrise poster')).toHaveJSProperty(
    'naturalWidth',
    480
  )
  expect(await (await request.get('/api/display')).text()).not.toContain(
    'test-fixture'
  )
  await expect(page.locator('header')).toHaveCSS('opacity', '0', {
    timeout: 7000
  })
  await capture('episode')
  await request.get(process.env.EMBY_URL + '/idle')
  await expect(page.getByText('Waiting for playback')).toBeVisible({
    timeout: 8000
  })
  await page.getByText('Display settings').click()
  await page.getByText('Disconnect Emby').click()
  await page.getByText('Confirm disconnect and remove token').click()
  await expect(
    page.getByRole('heading', { name: 'Connect to Emby' })
  ).toBeVisible()
  expect(failures).toEqual([])
})
