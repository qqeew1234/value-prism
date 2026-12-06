import { expect, test } from '@playwright/test';

test.describe('Value Prism Global Terminal E2E', () => {
  test('renders all 5 routes with zero console errors, TradingView v5 canvas & Gemini-disabled state', async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    // 1. Global Value Pulse (/)
    await page.goto('/');
    await expect(page.getByText('Value Prism', { exact: true })).toBeVisible();
    await expect(page.getByText('Global Developed Value Universe Map')).toBeVisible();
    await expect(page.getByText('Gemini API: OFF')).toBeVisible();

    // 2. Screener (/screener) + Currency Toggle + Watchlist
    await page.goto('/screener');
    await expect(page.getByText('Multi-Exchange Developed Value Screener')).toBeVisible();
    await page.getByRole('button', { name: 'USD (ECB FX)' }).click();
    await expect(page.getByText(/23 MSCI World markets/)).toBeVisible();

    // 3. Equity Workbench (/stocks/BBG001S5V8V9) + TradingView v5 Canvas + Gemini Disabled Banner
    await page.goto('/stocks/BBG001S5V8V9');
    await expect(page.getByRole('heading', { name: 'Shell plc' })).toBeVisible();
    await expect(page.locator('canvas').first()).toBeVisible();
    await expect(page.getByText(/Gemini Live API Disabled/i)).toBeVisible();

    // 4. Anchor ETFs (/etfs) -> click IWVL -> dedicated /etfs/IWVL detail page -> Open in Screener
    await page.goto('/etfs');
    await expect(page.getByRole('heading', { name: /Anchor Global Value ETFs/i })).toBeVisible();
    await expect(page.getByText('Indexed / Declared')).toBeVisible();
    await page.locator('table a[href="/etfs/IWVL"]').first().click();
    await expect(page).toHaveURL(/\/etfs\/IWVL$/);
    await expect(page.getByText('GICS Sector Allocation (Indexed Constituents)')).toBeVisible();
    await page.getByRole('link', { name: 'Open Holdings in Screener' }).click();
    await expect(page).toHaveURL(/\/screener\?etfs=IWVL$/);

    // 5. Catalyst Wire (/wire)
    await page.goto('/wire');
    await expect(page.getByText('Daily Ingestion & Gemini Batch Pipeline')).toBeVisible();

    expect(consoleErrors).toEqual([]);
  });
});
