import { defineConfig } from 'vitest/config';

import { config } from 'dotenv';

config({
  path: '.env.test',
  override: true,
});

export default defineConfig({
  test: {
    environment: 'node',
    include: ['test/**/*.integration-spec.ts'],
    fileParallelism: false,
    clearMocks: true,
    restoreMocks: true,
    testTimeout: 15000,
    hookTimeout: 30000,
  },
});
