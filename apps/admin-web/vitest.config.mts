import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],

  resolve: {
    tsconfigPaths: true,
  },

  test: {
    exclude: [
      '**/node_modules/**',
      '**/.next/**',
      '**/.git/**',
      'tests/integration/**',
      'tests/e2e/**',
    ],
    environment: 'jsdom',

    include: ['src/**/*.test.{ts,tsx}'],

    setupFiles: ['./vitest.setup.ts'],

    clearMocks: true,
    restoreMocks: true,
  },
});
