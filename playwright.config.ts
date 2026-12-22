import { defineConfig, devices } from '@playwright/test';

// Configuration E2E du Simulateur d'Impact Nucléaire (couche web autonome, 2D).
// Un serveur statique sert web/ ; les tests vérifient le pipeline complet.
export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:8123',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: {
    command: 'node tools/static-server.js 8123 web',
    url: 'http://localhost:8123',
    reuseExistingServer: true,
    timeout: 30000,
  },
});
