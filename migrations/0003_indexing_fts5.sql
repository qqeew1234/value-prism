-- Value Prism D1 Migration 0003: Composite Screener Indexes & FTS5 Full-Text Search

CREATE INDEX IF NOT EXISTS idx_securities_screener_rank
  ON securities(etf_overlap_count DESC, piotroski_f_score DESC, market_cap_usd_billions DESC);

CREATE INDEX IF NOT EXISTS idx_securities_valuation
  ON securities(fwd_pe ASC, pb_ratio ASC, shareholder_yield_pct DESC);

CREATE INDEX IF NOT EXISTS idx_holdings_etf_date
  ON etf_holding_snapshots(etf_ticker, as_of_date DESC, weight_pct DESC);

CREATE INDEX IF NOT EXISTS idx_listings_ticker
  ON exchange_listings(local_ticker COLLATE NOCASE);

CREATE VIRTUAL TABLE IF NOT EXISTS securities_fts USING fts5(
  security_id UNINDEXED,
  share_class_figi,
  isin,
  name,
  tickers,
  country_code,
  gics_sector,
  gics_industry,
  tokenize='unicode61'
);
