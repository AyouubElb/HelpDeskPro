import { defineConfig, devices } from '@playwright/test';

const API_PORT = 3100;
const CLIENT_PORT = 5174;

export default defineConfig({
  testDir: 'e2e',
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  // Journeys share one seeded database.
  workers: 1,
  use: { baseURL: `http://localhost:${CLIENT_PORT}`, trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'npm run serve:e2e',
      cwd: '../server',
      url: `http://localhost:${API_PORT}/api/docs.json`,
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: `npm run dev -- --port ${CLIENT_PORT}`,
      url: `http://localhost:${CLIENT_PORT}`,
      reuseExistingServer: false,
      env: { VITE_API_URL: `http://localhost:${API_PORT}/api` },
    },
  ],
});
