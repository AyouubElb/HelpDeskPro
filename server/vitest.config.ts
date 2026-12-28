import { configDefaults, defineConfig } from 'vitest/config';
import { TEST_DATABASE, testDatabaseUrl } from './src/test/db.js';

export default defineConfig({
  test: {
    // Wins over server/.env: process.loadEnvFile never overrides a variable already set.
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: testDatabaseUrl(TEST_DATABASE),
      JWT_SECRET: 'test-only-secret-that-is-at-least-32-characters-long',
      CLIENT_URL: 'http://localhost:5173',
    },
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          include: ['src/**/*.test.ts'],
          exclude: [...configDefaults.exclude, 'src/**/*.int.test.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'integration',
          include: ['src/**/*.int.test.ts'],
          globalSetup: ['src/test/global-setup.ts'],
          setupFiles: ['src/test/setup-integration.ts'],
          // Every file truncates the same database.
          fileParallelism: false,
          // Each login runs bcrypt, which is slow on a busy machine.
          testTimeout: 20_000,
        },
      },
    ],
  },
});
