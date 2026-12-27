import { defineConfig } from '@playwright/test'
const baseURL = 'http://127.0.0.1:' + process.env.PORT
export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  reporter: [['line'], ['html', { open: 'never' }]],
  use: { baseURL, trace: 'off' },
  webServer: { command: 'bun run start', url: baseURL },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1360, height: 850 } } },
    { name: 'mobile', use: { viewport: { width: 390, height: 844 } } },
    { name: 'portrait', use: { viewport: { width: 1080, height: 1920 } } }
  ]
})
