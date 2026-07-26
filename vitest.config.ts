import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    clearMocks: true,
    env: {
      AUTH0_AUDIENCE: 'https://api.test',
      AUTH0_CLIENT_ID: 'test-client-id',
      AUTH0_CLIENT_SECRET: 'test-client-secret',
      AUTH0_DOMAIN: 'auth.test',
      CORE_API_URL: 'https://core-api.test',
      CORE_API_SERVICE_TOKEN: 'test-service-token',
      NODE_CONFIG_ENV: 'local',
    },
    environment: 'node',
    globals: true,
    include: ['src/**/*.test.ts', 'test/**/*.test.ts', 'tests/**/*.test.ts'],
    setupFiles: ['src/test/setup.ts'],
  },
})
