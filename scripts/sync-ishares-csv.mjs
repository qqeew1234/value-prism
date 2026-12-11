#!/usr/bin/env node
/**
 * Daily iShares public holdings CSV fetcher for GitHub Actions -> Cloudflare Worker D1 ingestion.
 *
 * Uses standard Playwright Chromium (no stealth/WAF/CAPTCHA bypasses).
 * If a target page presents an Access Denied / bot challenge / HTML gate, it logs a clear warning
 * and skips that ETF cleanly so the Worker falls back to SEC EDGAR Form N-PORT + existing D1 holdings.
 */
import fs from 'node:fs/promises';
import { chromium } from '@playwright/test';

const TARGETS = [
  {
    ticker: 'IWVL',
    pageUrl: 'https://www.ishares.com/uk/individual/en/products/270048/ishares-msci-world-value-factor-ucits-etf',
  },
  {
    ticker: 'EFV',
    pageUrl: 'https://www.ishares.com/us/products/239639/ishares-msci-eafe-value-etf',
  },
  {
    ticker: 'VLUE',
    pageUrl: 'https://www.ishares.com/us/products/251616/ishares-msci-usa-value-factor-etf',
  },
];

const BLOCKED_PATTERN = /access denied|captcha|verify you are human|unusual traffic|edgesuite\.net/i;

function isValidHoldingsCsv(text) {
  if (!text || text.length < 100) return false;
  const head = text.trimStart().slice(0, 64).toLowerCase();
  if (head.startsWith('<!doctype html') || head.startsWith('<html')) return false;
  const lines = text.split(/\r?\n/).slice(0, 30);
  return lines.some((line) => {
    const lower = line.toLowerCase();
    return lower.includes('ticker') && lower.includes('name');
  });
}

async function fetchSingleEtfCsv(browser, target) {
  const context = await browser.newContext({ acceptDownloads: true });
  const page = await context.newPage();
  page.setDefaultTimeout(30_000);

  try {
    console.log(`[ishares] Opening ${target.ticker}: ${target.pageUrl}`);
    const response = await page.goto(target.pageUrl, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    const status = response?.status() ?? 0;
    const bodyPreview = (await page.content()).slice(0, 4000);

    if (status === 403 || BLOCKED_PATTERN.test(bodyPreview)) {
      console.warn(`[ishares] ${target.ticker} skipped: blocked or gated (HTTP ${status})`);
      return null;
    }

    // Locate official public CSV download anchor on the product page.
    // iShares renders this anchor aria-hidden / 0x0 (data-id="holdings-csv-link")
    // for JS-triggered downloads, so locator.click() never becomes actionable:
    // it hangs until its own timeout. The href itself is a plain public CSV URL.
    const csvLink = page.locator('a[href*="fileType=csv"], a[href*="holdings"][href*="csv"], a[href$=".csv"]').first();
    if ((await csvLink.count()) === 0) {
      console.warn(`[ishares] ${target.ticker} skipped: no public CSV download link found on page`);
      return null;
    }

    const csvHref = await csvLink.getAttribute('href');
    if (!csvHref) {
      console.warn(`[ishares] ${target.ticker} skipped: CSV download link has no href`);
      return null;
    }
    const csvUrl = new URL(csvHref, page.url()).href;

    // Strategy 1: GET the public CSV href directly in the same browser context
    // (shares the product page's cookies; no click/download event involved).
    try {
      const res = await context.request.get(csvUrl, { timeout: 30_000 });
      const csvText = res.ok() ? await res.text() : '';
      if (isValidHoldingsCsv(csvText)) {
        console.log(`[ishares] ${target.ticker} downloaded valid CSV (${csvText.length} bytes)`);
        return csvText;
      }
      console.warn(`[ishares] ${target.ticker} direct CSV GET unusable (HTTP ${res.status()}); falling back to click`);
    } catch (err) {
      console.warn(`[ishares] ${target.ticker} direct CSV GET failed (${err instanceof Error ? err.message : String(err)}); falling back to click`);
    }

    // Strategy 2: click through for visible/legacy download links.
    const downloadPromise = page.waitForEvent('download', { timeout: 15_000 });
    // Attach a handler immediately: if click() outlasts the download timeout,
    // the rejection would otherwise be unhandled and crash the process as an
    // uncaught exception instead of reaching the catch below.
    downloadPromise.catch(() => {});
    await csvLink.click({ timeout: 10_000, force: true });
    const download = await downloadPromise;
    const downloadPath = await download.path();
    if (!downloadPath) {
      console.warn(`[ishares] ${target.ticker} skipped: download path unavailable`);
      return null;
    }

    const csvText = await fs.readFile(downloadPath, 'utf8');
    if (!isValidHoldingsCsv(csvText)) {
      console.warn(`[ishares] ${target.ticker} skipped: downloaded content is not a valid holdings CSV`);
      return null;
    }

    console.log(`[ishares] ${target.ticker} downloaded valid CSV (${csvText.length} bytes)`);
    return csvText;
  } catch (err) {
    const reason = (err instanceof Error ? err.message : String(err)).split('\n')[0];
    console.warn(`[ishares] ${target.ticker} skipped: ${reason}`);
    return null;
  } finally {
    await context.close();
  }
}

async function main() {
  const dryRun = process.argv.includes('--dry-run') || process.env.DRY_RUN === 'true';
  const updateExistingOnly = process.env.UPDATE_EXISTING_ONLY !== 'false';
  const workerUrl = (process.env.VALUE_PRISM_WORKER_URL || '').trim().replace(/\/+$/, '');
  const syncToken = (process.env.SYNC_ADMIN_TOKEN || '').trim();

  const browser = await chromium.launch({ headless: true });
  const holdingsCsvByEtf = {};

  try {
    for (const target of TARGETS) {
      const csv = await fetchSingleEtfCsv(browser, target);
      if (csv) {
        holdingsCsvByEtf[target.ticker] = csv;
      }
    }
  } finally {
    await browser.close();
  }

  const collectedTickers = Object.keys(holdingsCsvByEtf);
  console.log(`[ishares] Collected ${collectedTickers.length}/${TARGETS.length} CSVs: ${collectedTickers.join(', ') || 'none'}`);

  if (collectedTickers.length === 0) {
    console.log('[ishares] No CSVs collected (WAF/HTML gate or unavailable); Worker retains SEC N-PORT + existing D1 holdings.');
    return;
  }

  if (dryRun || !workerUrl) {
    console.log('[ishares] Dry-run or VALUE_PRISM_WORKER_URL not configured; skipping POST /api/jobs/ingest-holdings.');
    return;
  }

  const headers = { 'Content-Type': 'application/json' };
  if (syncToken) {
    headers['x-sync-token'] = syncToken;
  }

  // Bound the POST so a hung Worker connection fails the job fast instead of
  // burning the whole Actions timeout (the holdings pipeline itself is <60s).
  const res = await fetch(`${workerUrl}/api/jobs/ingest-holdings`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ holdingsCsvByEtf, updateExistingOnly }),
    signal: AbortSignal.timeout(180_000),
  });

  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Worker ingest-holdings failed (HTTP ${res.status}): ${text.slice(0, 300)}`);
  }

  console.log(`[ishares] Worker ingest-holdings succeeded: ${text.slice(0, 400)}`);
}

main().catch((err) => {
  console.error('[ishares] Fatal error:', err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
