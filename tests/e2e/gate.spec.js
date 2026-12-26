import { expect, test } from '@playwright/test';
test('會通過', async ({ page }) => { await page.goto('/'); await expect(page).toHaveTitle('雲上試煉'); });
test('故意失敗', async ({ page }) => { await page.goto('/'); await expect(page).toHaveTitle('不存在的標題', { timeout: 2000 }); });
