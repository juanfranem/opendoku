import { defineConfig } from '@playwright/test';

/** Regenerates the README images in docs/images: `npm run screenshots`. */
const PORT = 4173;

export default defineConfig({
  testDir: '.',
  workers: 1,
  reporter: 'list',
  use: { baseURL: `http://localhost:${PORT}`, browserName: 'chromium', locale: 'en-US' },
  webServer: {
    command: `npm run build && npm run preview -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: true,
  },
});
