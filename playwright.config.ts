import { defineConfig, devices } from '@playwright/test';
import {
  E2E_API_PORT,
  E2E_API_URL,
  E2E_DATABASE_URL,
  E2E_WEB_PORT,
  E2E_WEB_URL,
} from './e2e/helpers/constants';

export default defineConfig({
  testDir: './e2e/tests',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: {
    timeout: 15_000,
  },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: E2E_WEB_URL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
  ],
  webServer: [
    {
      command: 'node apps/api/dist/index.js',
      url: `${E2E_API_URL}/health`,
      reuseExistingServer: false,
      timeout: 30_000,
      env: {
        ...process.env,
        NODE_ENV: 'test',
        PORT: String(E2E_API_PORT),
        WEB_ORIGIN: E2E_WEB_URL,
        DATABASE_URL: E2E_DATABASE_URL,
        REDIS_URL: '',
        E2E_MOCK_LLM: '1',
        LOG_LEVEL: 'warn',
        MAINTENANCE_INTERVAL_MINUTES: '0',
      },
    },
    {
      command: 'node apps/web/.output/server/index.mjs',
      url: E2E_WEB_URL,
      reuseExistingServer: false,
      timeout: 30_000,
      env: {
        ...process.env,
        NODE_ENV: 'production',
        PORT: String(E2E_WEB_PORT),
        HOST: '127.0.0.1',
        NUXT_API_BASE: `http://127.0.0.1:${E2E_API_PORT}`,
        NUXT_PUBLIC_API_BASE: E2E_API_URL,
      },
    },
  ],
});
