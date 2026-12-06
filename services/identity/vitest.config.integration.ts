import { config } from 'dotenv';

import { defineConfig } from 'vitest/config';

config({
  path: '.env.test',
  override: true,
});

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl || new URL(databaseUrl).pathname !== '/identity_test_db') {
  throw new Error('Integration tests require identity_test_db');
}

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    globals: true,

    include: ['test/**/*.integration-spec.ts'],

    fileParallelism: false,

    testTimeout: 15000,

    hookTimeout: 15000,
  },
});
