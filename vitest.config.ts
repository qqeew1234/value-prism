import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    globals: false,
    // Integration tests exercise POST /api/jobs/sync, whose fx stage performs a
    // live ECB/Frankfurter fetch; 5s is flaky under CI network variance.
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
