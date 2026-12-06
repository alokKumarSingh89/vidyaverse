import { config } from 'dotenv';

import { defineConfig } from 'vitest/config';

config({
  path: '.env.test',
  override: true,
});

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl || new URL(databaseUrl).pathname !== '/identity_test_db') {
  throw new Error('E2E tests require identity_test_db');
}

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },

  test: {
    globals: true,

    root: './',

    include: ['**/*.e2e-spec.ts'],

    fileParallelism: false,

    hookTimeout: 15000,

    testTimeout: 15000,
  },
});
