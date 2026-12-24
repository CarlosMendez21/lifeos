import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globalSetup: ['./test/global-setup.ts'],
    env: { DATABASE_URL: 'file:../../../data/test.db' },
    fileParallelism: false,
    testTimeout: 30000,
    hookTimeout: 120000,
  },
});
