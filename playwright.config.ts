import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e/tests',

  testMatch: '**/*.spec.ts',

  fullyParallel: false,

  forbidOnly: !!process.env.CI,

  // In CI a failed test runs once more, only so Playwright can tell a
  // flaky test from a broken one. A test that passes on the retry still
  // fails the run: flakiness is a bug to fix, not to retry away.
  retries: process.env.CI ? 1 : 0,
  failOnFlakyTests: !!process.env.CI,

  // One worker: the tests share one database.
  workers: 1,

  reporter: process.env.CI ? [['html'], ['github']] : [['html'], ['list']],

  // Scoring is slow.
  timeout: 60000,

  expect: {
    timeout: 10000
  },

  use: {
    baseURL: process.env.E2E_BASE_URL || 'http://localhost:3000',

    trace: 'retain-on-failure',

    screenshot: 'only-on-failure',

    video: 'retain-on-failure',

    // Microphone permission is set per project: Playwright knows it only on
    // Chromium, and Firefox and WebKit fail to create a context with it.

    viewport: { width: 1280, height: 720 }
  },

  // The mobile projects run only e2e/tests/mobile/ on Chromium, so CI installs
  // Chromium alone. Firefox and WebKit run in the nightly only
  // (E2E_CROSS_BROWSER=true), without the Chromium-only visual, a11y, mobile
  // and recording specs.
  projects: [
    {
      name: 'chromium-desktop',
      testIgnore: /[\\/]mobile[\\/]/,
      use: {
        ...devices['Desktop Chrome'],
        launchOptions: {
          args: [
            '--use-fake-ui-for-media-stream',
            '--use-fake-device-for-media-stream',
            '--allow-file-access'
          ]
        },
        permissions: ['microphone']
      }
    },
    {
      name: 'mobile-iphone',
      testMatch: /[\\/]mobile[\\/]/,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 375, height: 812 },
        launchOptions: {
          args: [
            '--use-fake-ui-for-media-stream',
            '--use-fake-device-for-media-stream',
            '--allow-file-access'
          ]
        },
        permissions: ['microphone']
      }
    },
    {
      name: 'tablet-ipad',
      testMatch: /[\\/]mobile[\\/]/,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 768, height: 1024 },
        launchOptions: {
          args: [
            '--use-fake-ui-for-media-stream',
            '--use-fake-device-for-media-stream',
            '--allow-file-access'
          ]
        },
        permissions: ['microphone']
      }
    },
    {
      name: 'desktop-1024',
      testMatch: /[\\/]mobile[\\/]/,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1024, height: 768 },
        launchOptions: {
          args: [
            '--use-fake-ui-for-media-stream',
            '--use-fake-device-for-media-stream',
            '--allow-file-access'
          ]
        },
        permissions: ['microphone']
      }
    },
    ...(process.env.E2E_CROSS_BROWSER === 'true'
      ? [
          {
            name: 'firefox-desktop',
            testIgnore: /[\\/](mobile|visual|a11y)[\\/]|recording-flow\.spec\.ts$/,
            use: { ...devices['Desktop Firefox'] }
          },
          {
            name: 'webkit-desktop',
            testIgnore: /[\\/](mobile|visual|a11y)[\\/]|recording-flow\.spec\.ts$/,
            use: { ...devices['Desktop Safari'] }
          }
        ]
      : [])
  ],

  webServer: process.env.CI
    ? undefined
    : {
        command: 'docker compose -f ops/docker/compose.dev.yml up',
        url: 'http://localhost:3000',
        timeout: 180000, // 3 minutes for full stack startup
        reuseExistingServer: true,
        stdout: 'pipe',
        stderr: 'pipe'
      }
});
