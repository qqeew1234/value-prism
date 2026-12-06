/**
 * Modular UK RNS / FCA MIRA (2027) and EU ESAP (July 2027) regulatory adapters.
 * Provides clean bridge interfaces today and drop-in hooks for official 2027 programmatic APIs.
 */

export interface RegulatoryBridgeNotice {
  regime: 'UK_RNS' | 'EU_ESAP';
  identifier: string; // Ticker or LEI
  docCode: string;
  title: string;
  filedAt: string;
  sourceUrl: string;
}

export class UkRnsNsmAdapter {
  readonly regime = 'UK_RNS' as const;
  readonly fcaMiraTargetYear = 2027;

  normalizeRnsHeadline(ticker: string, title: string, url: string, filedAt: string): RegulatoryBridgeNotice {
    return {
      regime: this.regime,
      identifier: ticker.toUpperCase(),
      docCode: title.toLowerCase().includes('own shares') ? 'RNS-POS' : 'RNS-REG',
      title: title.trim(),
      filedAt,
      sourceUrl: url,
    };
  }
}

export class EuEsapAdapter {
  readonly regime = 'EU_ESAP' as const;
  readonly publicApiLaunchTarget = '2027-07';

  normalizeLeiBridge(lei: string, docCode: string, title: string, url: string, filedAt: string): RegulatoryBridgeNotice {
    return {
      regime: this.regime,
      identifier: lei.trim().toUpperCase(),
      docCode,
      title: title.trim(),
      filedAt,
      sourceUrl: url,
    };
  }
}
