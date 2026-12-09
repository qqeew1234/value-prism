import { describe, expect, it } from 'vitest';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { ALLOWED_COUNTRY_CODES, validateDevelopedEquity } from '@/shared/allowlist';
import {
  buildContentSecurityPolicy,
  buildSecurityHeaders,
  INLINE_THEME_SCRIPT_SHA256,
  YUNYUN_HUB_ORIGIN,
} from '@/shared/securityHeaders';
import { SEED_HOLDINGS, SEED_LISTINGS, SEED_SECURITIES } from '@/worker/db/seedData';

function collectFiles(dir: string, exts: string[]): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(full, exts));
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      results.push(full);
    }
  }
  return results;
}

describe('Value Prism Static Compliance & Architecture Audit', () => {
  const srcRoot = path.resolve(process.cwd(), 'src');
  const srcFiles = collectFiles(srcRoot, ['.ts', '.tsx']);

  it('contains zero deprecated/disallowed Gemini model IDs across src/', () => {
    const forbidden = [/gemini-2\.5-/i, /gemini-2\.0-/i, /gemini-1\.5-/i, /gemini-3\.8-flash/i];
    for (const file of srcFiles) {
      if (file.endsWith('model-policy.ts')) continue;
      const content = fs.readFileSync(file, 'utf8');
      for (const pattern of forbidden) {
        expect(content, `Forbidden Gemini model pattern ${pattern} in ${file}`).not.toMatch(pattern);
      }
    }
  });

  it('contains zero deprecated TradingView v4 chart calls and enforces v5 + attributionLogo: true', () => {
    const chartFile = path.resolve(srcRoot, 'client/components/charts/ValuePrismChart.tsx');
    const chartContent = fs.readFileSync(chartFile, 'utf8');

    expect(chartContent).toContain('CandlestickSeries');
    expect(chartContent).toContain('HistogramSeries');
    expect(chartContent).toContain('createSeriesMarkers');
    expect(chartContent).toContain('attributionLogo: true');

    for (const file of srcFiles) {
      const content = fs.readFileSync(file, 'utf8');
      expect(content, `Deprecated v4 addCandlestickSeries in ${file}`).not.toContain('addCandlestickSeries');
      expect(content, `Deprecated v4 addHistogramSeries in ${file}`).not.toContain('addHistogramSeries');
      expect(content, `Deprecated v4 setMarkers in ${file}`).not.toContain('.setMarkers(');
    }
  });

  it('ensures 100% of seeded securities pass allowlist, cover all 23 developed markets, and AVDV holds small-cap value', () => {
    expect(SEED_SECURITIES.length).toBeGreaterThanOrEqual(45);
    const coveredCountries = new Set<string>();
    for (const sec of SEED_SECURITIES) {
      coveredCountries.add(sec.countryCode);
      const listings = SEED_LISTINGS.filter((l) => l.securityId === sec.id);
      expect(listings.length).toBeGreaterThan(0);
      for (const l of listings) {
        const res = validateDevelopedEquity({ countryCode: sec.countryCode, mic: l.mic, assetClass: 'EQUITY' });
        expect(res.allowed, `${sec.name} (${sec.countryCode}/${l.mic}) failed allowlist`).toBe(true);
      }
    }
    expect(coveredCountries.size).toBe(ALLOWED_COUNTRY_CODES.length);

    const avdvSecIds = SEED_HOLDINGS.filter((h) => h.etfTicker === 'AVDV').map((h) => h.securityId);
    expect(avdvSecIds.length).toBeGreaterThanOrEqual(10);
    for (const sid of avdvSecIds) {
      const sec = SEED_SECURITIES.find((s) => s.id === sid)!;
      expect(sec.marketCapUsdBillions, `AVDV holding ${sec.name} should be small/mid cap`).toBeLessThanOrEqual(15);
    }
  });

  it('ensures EU DSM Art. 15 DDL has no full article body column in news_source_articles', () => {
    const ddl = fs.readFileSync(path.resolve(process.cwd(), 'migrations/0001_init.sql'), 'utf8');
    const match = ddl.match(/CREATE TABLE IF NOT EXISTS news_source_articles\s*\(([\s\S]*?)\);/i);
    expect(match).toBeTruthy();
    const tableDef = match![1].toLowerCase();
    expect(tableDef).not.toMatch(/\bbody\b/);
    expect(tableDef).not.toMatch(/\bfull_text\b/);
    expect(tableDef).toContain('short_snippet');
    expect(tableDef).toContain('canonical_url');
  });

  it('contains zero hardcoded API keys or secrets in src/', () => {
    const secretPatterns = [/AIza[0-9A-Za-z_-]{30,}/, /sk-[0-9A-Za-z]{20,}/];
    for (const file of srcFiles) {
      const content = fs.readFileSync(file, 'utf8');
      for (const p of secretPatterns) {
        expect(content, `Potential hardcoded secret in ${file}`).not.toMatch(p);
      }
    }
  });

  it('keeps public/_headers in strict parity with the shared security-header policy', () => {
    const headersFile = path.resolve(process.cwd(), 'public/_headers');
    const content = fs.readFileSync(headersFile, 'utf8');

    // Every base header + the production CSP from the single source module must appear verbatim.
    const expected = buildSecurityHeaders({ production: true });
    for (const [name, value] of Object.entries(expected)) {
      expect(content, `${name} missing from public/_headers`).toContain(`${name}: ${value}`);
    }

    // The asset-served document must use the strict production CSP (no dev eval/inline scripts).
    const prodCsp = buildContentSecurityPolicy({ production: true });
    expect(prodCsp).not.toContain("'unsafe-inline' 'unsafe-eval'");
    expect(content).toContain('Content-Security-Policy: ' + prodCsp);

    // Content-hashed bundles stay immutable at the edge and in the browser.
    expect(content).toMatch(/\/assets\/\*[\s\S]*?Cache-Control: public, max-age=31536000, immutable/);
  });

  it('loads the yunyun.page hub nav widget with CSP origins scoped to that hub', () => {
    expect(YUNYUN_HUB_ORIGIN).toBe('https://yunyun.page');

    const html = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
    expect(html).toContain(
      '<script src="https://yunyun.page/nav.js" data-position="bottom-right" defer></script>',
    );

    // The widget's script, projects.json fetch, and hub/project icons must be allowed by
    // the production CSP — and only from the yunyun.page hub origins.
    const prodCsp = buildContentSecurityPolicy({ production: true });
    expect(prodCsp).toContain(`script-src 'self' '${INLINE_THEME_SCRIPT_SHA256}' https://yunyun.page;`);
    expect(prodCsp).toContain("connect-src 'self' https://yunyun.page;");
    expect(prodCsp).toContain("img-src 'self' data: https://yunyun.page https://*.yunyun.page;");
    // The widget's shadow-root <style> element is governed by style-src-elem.
    expect(prodCsp).toContain("style-src-elem 'self' 'unsafe-inline' https://fonts.googleapis.com;");
  });

  it('ships SEO metadata, a favicon, and robots.txt in the static shell', () => {
    const html = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
    expect(html).toContain('name="description"');
    expect(html).toContain('property="og:title"');
    expect(html).toContain('rel="canonical"');
    expect(html).toContain('href="/favicon.svg"');
    expect(fs.existsSync(path.resolve(process.cwd(), 'public/favicon.svg'))).toBe(true);
    const robots = fs.readFileSync(path.resolve(process.cwd(), 'public/robots.txt'), 'utf8');
    expect(robots).toContain('User-agent: *');
  });

  it('keeps the CSP inline-script hash in sync with the theme bootstrap in index.html', async () => {
    const extractInlineScript = (html: string): string | null => html.match(/<script>([\s\S]*?)<\/script>/)?.[1] ?? null;
    const sha256Base64 = (text: string): string =>
      'sha256-' + crypto.createHash('sha256').update(text, 'utf8').digest('base64');

    const sourceHtml = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
    const sourceScript = extractInlineScript(sourceHtml);
    expect(sourceScript, 'index.html must keep its inline theme-bootstrap script').toBeTruthy();
    const sourceHash = sha256Base64(sourceScript!);
    expect(
      sourceHash,
      `index.html inline script hash drifted from INLINE_THEME_SCRIPT_SHA256 — regenerate it (expected: ${sourceHash})`,
    ).toBe(INLINE_THEME_SCRIPT_SHA256);

    // If a production build is present, the served document must hash identically.
    const distHtmlPath = path.resolve(process.cwd(), 'dist/client/index.html');
    if (fs.existsSync(distHtmlPath)) {
      const distScript = extractInlineScript(fs.readFileSync(distHtmlPath, 'utf8'));
      expect(distScript).toBeTruthy();
      expect(sha256Base64(distScript!)).toBe(INLINE_THEME_SCRIPT_SHA256);
    }
  });
});
