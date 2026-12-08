import { defineConfig } from '@playwright/test';

// Requires `java` on PATH for the emulators and a prior `wxt build --mode development`.
export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.e2e.ts',
  workers: 1,
  timeout: 90_000,
  reporter: 'list',
  webServer: {
    command: 'pnpm --filter @focus/firebase-infra emulators',
    cwd: '../..',
    url: 'http://localhost:8080',
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
