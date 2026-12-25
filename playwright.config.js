import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  testMatch: '**/*.spec.js',
  timeout: 300_000,
  workers: 1,
  reporter: 'list',
  use: {
    actionTimeout: 10_000,
    baseURL: 'http://127.0.0.1:4173',
    viewport: { width: 960, height: 540 },
    launchOptions: {
      // 沒有 GPU 的環境（CI、容器）也能以軟體渲染執行 WebGL
      args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
      executablePath: process.env.CHROME_PATH || undefined,
    },
  },
  webServer: { command: 'npm run build && npm run preview -- --strictPort', url: 'http://127.0.0.1:4173', reuseExistingServer: true },
});
