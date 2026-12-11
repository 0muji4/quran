import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e/tests',

  testMatch: '**/e2e/tests/**/*.spec.ts',

  testIgnore: ['**/apps/**', '**/packages/**', '**/*.test.ts', '**/*.test.tsx', '**/__tests__/**'],

  fullyParallel: false,

  forbidOnly: !!process.env.CI,

  retries: process.env.CI ? 2 : 0,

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

    // Grant microphone permission (required for MediaRecorder)
    permissions: ['microphone'],

    viewport: { width: 1280, height: 720 }
  },

  // The mobile, tablet and 1024 projects run only e2e/tests/mobile/ and stay on
  // Chromium, so CI installs Chromium alone.
  projects: [
    {
      name: 'chromium-desktop',
      testIgnore: /[\\/]mobile[\\/]/,
      use: { ...devices['Desktop Chrome'] }
    },
    {
      name: 'mobile-iphone',
      testMatch: /[\\/]mobile[\\/]/,
      use: { ...devices['Desktop Chrome'], viewport: { width: 375, height: 812 } }
    },
    {
      name: 'tablet-ipad',
      testMatch: /[\\/]mobile[\\/]/,
      use: { ...devices['Desktop Chrome'], viewport: { width: 768, height: 1024 } }
    },
    {
      name: 'desktop-1024',
      testMatch: /[\\/]mobile[\\/]/,
      use: { ...devices['Desktop Chrome'], viewport: { width: 1024, height: 768 } }
    }
  ],

  webServer: {
    command: 'docker compose -f ops/docker/compose.dev.yml up',
    url: 'http://localhost:3000',
    timeout: 180000, // 3 minutes for full stack startup
    reuseExistingServer: !process.env.CI,
    stdout: 'pipe',
    stderr: 'pipe'
  }
});
