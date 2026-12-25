import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  timeout: 120_000,
  fullyParallel: true,
  workers: 3,
  use: { baseURL: 'http://127.0.0.1:4173' },
  webServer: {
    command: 'npx vite build --mode teste --outDir dist-teste && npx vite preview --outDir dist-teste --host 127.0.0.1 --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173',
  },
  projects: [
    { name: 'pc', testMatch: ['pc.spec.js', 'menu.spec.js'], use: { viewport: { width: 1280, height: 720 } } },
    { name: 'celular', testMatch: ['celular.spec.js', 'menu.spec.js'], use: { ...devices['Pixel 7'] } },
    { name: 'celular-deitado', testMatch: 'celular.spec.js', use: { ...devices['Pixel 7 landscape'] } },
  ],
});
