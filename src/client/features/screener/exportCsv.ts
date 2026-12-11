import type { ScreenerRow } from '@/worker/db/repository';

export function exportScreenerCsv(rows: ScreenerRow[], currency: string): void {
  const header = [
    'Ticker', 'Name', 'FIGI', 'Country', 'MIC', 'Sector', 'Price', 'Currency',
    'Fwd_PE', 'PB', 'EV_CFO', 'FCF_Yield_Pct', 'Shareholder_Yield_Pct', 'Piotroski_FScore', 'ETF_Overlap', 'Thesis_Status',
  ];
  const lines = [
    header.join(','),
    ...rows.map((r) =>
      [
        r.primaryListing.localTicker,
        `"${r.name.replace(/"/g, '""')}"`,
        r.shareClassFigi,
        r.countryCode,
        r.primaryListing.mic,
        `"${r.gicsSector}"`,
        r.displayPrice,
        r.displayCurrency,
        r.fwdPe,
        r.pbRatio,
        r.evToCfo,
        r.fcfYieldPct,
        r.shareholderYieldPct,
        r.piotroskiFScore,
        r.etfOverlapCount,
        r.thesisStatus,
      ].join(','),
    ),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `value-prism-screener-${currency.toLowerCase()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
