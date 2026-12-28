import { defineConfig } from '@playwright/test';

const ci = !!process.env.CI;

export default defineConfig({
  testDir: './tests/e2e',
  testMatch: '**/*.spec.js',
  timeout: 360_000,
  // CI 沒有顯示卡，每秒只有幾幀，遊戲會以慢動作前進；等待狀態改變的上限要用「遊戲來得及反應」來估，不是牆上時鐘的 5 秒
  expect: { timeout: 20_000 },
  workers: 1, // 軟體渲染很吃 CPU，同一台機器並行會互相拖慢；CI 改用多台機器分片
  fullyParallel: true, // 讓分片以「每個測試」而不是「每個檔案」為單位
  forbidOnly: ci,
  retries: 0, // 不自動重試：偶發失敗也要看得到，不能被當成通過
  reporter: ci ? [['list'], ['github'], ['json', { outputFile: 'test-results/e2e.json' }]] : 'list',
  use: {
    actionTimeout: 10_000,
    baseURL: 'http://127.0.0.1:4173',
    viewport: { width: 960, height: 540 },
    screenshot: 'only-on-failure',
    launchOptions: {
      // 沒有 GPU 的環境（CI、容器）也能以軟體渲染執行 WebGL
      args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
      executablePath: process.env.CHROME_PATH || undefined,
    },
  },
  webServer: [
    {
      // CI 直接測試「即將部署的那一份」dist，不重新建置
      command: `${process.env.E2E_USE_DIST ? '' : 'npm run build && '}npm run preview -- --strictPort`,
      url: 'http://127.0.0.1:4173',
      reuseExistingServer: !ci,
    },
    {
      // 真正的對戰伺服器，與正式使用的是同一支程式
      command: 'node server/index.js',
      env: { PORT: '8787', RECONNECT_SECONDS: '150' }, // 慢的測試機重新載入可能超過正式的 30 秒；期限本身由 tests/net 驗證
      url: 'http://127.0.0.1:8787/health',
      reuseExistingServer: !ci,
    },
    {
      // 同一支伺服器，但有資料庫（嵌入式 Postgres）：角色需要解鎖、進度會保存
      command: 'node server/index.js',
      env: { PORT: '8788', DATABASE_URL: 'memory:' },
      url: 'http://127.0.0.1:8788/health',
      reuseExistingServer: !ci,
    },
  ],
});
