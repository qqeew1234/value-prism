import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { validateDevelopedEquity } from '@/shared/allowlist';
import { SEED_LISTINGS, SEED_SECURITIES } from '@/worker/db/seedData';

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

  it('ensures 100% of seeded securities & listings pass the 23-country + 24-MIC allowlist', () => {
    expect(SEED_SECURITIES.length).toBeGreaterThanOrEqual(20);
    for (const sec of SEED_SECURITIES) {
      const listings = SEED_LISTINGS.filter((l) => l.securityId === sec.id);
      expect(listings.length).toBeGreaterThan(0);
      for (const l of listings) {
        const res = validateDevelopedEquity({ countryCode: sec.countryCode, mic: l.mic, assetClass: 'EQUITY' });
        expect(res.allowed, `${sec.name} (${sec.countryCode}/${l.mic}) failed allowlist`).toBe(true);
      }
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
});
