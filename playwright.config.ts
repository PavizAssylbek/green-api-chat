import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:4194'

export default defineConfig({
  testDir: './e2e',
  workers: 2,
  use: {
    screenshot: 'only-on-failure',
    launchOptions: {
      args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'],
    },
    baseURL,
    channel: 'chrome',
    locale: 'ru-RU',
    serviceWorkers: 'block',
  },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4194 --strictPort',
    url: baseURL,
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1366, height: 820 } } },
    {
      name: 'mobile',
      use: {
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
})
