-- Value Prism D1 Schema (Cloudflare D1 / SQLite)
-- Strict EU DSM Art. 15 compliance: news_source_articles contains NO body/full_text column.

CREATE TABLE IF NOT EXISTS anchor_etfs (
  id TEXT PRIMARY KEY,
  ticker TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  issuer TEXT NOT NULL,
  index_name TEXT NOT NULL,
  region_scope TEXT NOT NULL,
  ter_pct REAL NOT NULL,
  rebalance_freq TEXT NOT NULL,
  strategy_type TEXT NOT NULL,
  aum_billions_usd REAL NOT NULL,
  holdings_count INTEGER NOT NULL,
  weighted_pe REAL NOT NULL,
  weighted_pb REAL NOT NULL,
  price_usd REAL NOT NULL,
  day_change_pct REAL NOT NULL,
  last_synced_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS securities (
  id TEXT PRIMARY KEY,
  share_class_figi TEXT NOT NULL UNIQUE,
  isin TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  country_code TEXT NOT NULL,
  region TEXT NOT NULL,
  gics_sector TEXT NOT NULL,
  gics_industry TEXT NOT NULL,
  etf_overlap_count INTEGER NOT NULL,
  value_style_tags_json TEXT NOT NULL,
  piotroski_f_score INTEGER NOT NULL,
  piotroski_signals_json TEXT NOT NULL,
  fwd_pe REAL NOT NULL,
  pb_ratio REAL NOT NULL,
  ev_to_cfo REAL NOT NULL,
  fcf_yield_pct REAL NOT NULL,
  dividend_yield_pct REAL NOT NULL,
  buyback_yield_pct REAL NOT NULL,
  shareholder_yield_pct REAL NOT NULL,
  market_cap_usd_billions REAL NOT NULL,
  day_change_pct REAL NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS exchange_listings (
  id TEXT PRIMARY KEY,
  security_id TEXT NOT NULL,
  mic TEXT NOT NULL,
  exchange_name TEXT NOT NULL,
  local_ticker TEXT NOT NULL,
  currency TEXT NOT NULL,
  iana_timezone TEXT NOT NULL,
  is_primary INTEGER NOT NULL DEFAULT 0,
  delay_type TEXT NOT NULL,
  last_price REAL NOT NULL,
  day_change_pct REAL NOT NULL,
  FOREIGN KEY (security_id) REFERENCES securities(id),
  UNIQUE (mic, local_ticker)
);

CREATE TABLE IF NOT EXISTS etf_holding_snapshots (
  id TEXT PRIMARY KEY,
  etf_ticker TEXT NOT NULL,
  security_id TEXT NOT NULL,
  as_of_date TEXT NOT NULL,
  weight_pct REAL NOT NULL,
  market_value_usd_millions REAL NOT NULL,
  shares_held INTEGER NOT NULL,
  FOREIGN KEY (security_id) REFERENCES securities(id),
  UNIQUE (etf_ticker, security_id, as_of_date)
);

CREATE TABLE IF NOT EXISTS rebalancing_diffs (
  id TEXT PRIMARY KEY,
  etf_ticker TEXT NOT NULL,
  security_id TEXT NOT NULL,
  security_name TEXT NOT NULL,
  share_class_figi TEXT NOT NULL,
  primary_ticker TEXT NOT NULL,
  detected_date TEXT NOT NULL,
  change_type TEXT NOT NULL,
  previous_weight_pct REAL NOT NULL,
  new_weight_pct REAL NOT NULL,
  weight_delta_pct REAL NOT NULL,
  event_cycle TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS daily_bars (
  listing_id TEXT NOT NULL,
  timestamp_sec INTEGER NOT NULL,
  open REAL NOT NULL,
  high REAL NOT NULL,
  low REAL NOT NULL,
  close REAL NOT NULL,
  volume INTEGER NOT NULL,
  PRIMARY KEY (listing_id, timestamp_sec),
  FOREIGN KEY (listing_id) REFERENCES exchange_listings(id)
);

CREATE TABLE IF NOT EXISTS fx_rates (
  base_currency TEXT NOT NULL,
  quote_currency TEXT NOT NULL,
  rate REAL NOT NULL,
  provider TEXT NOT NULL,
  as_of_date TEXT NOT NULL,
  PRIMARY KEY (base_currency, quote_currency, provider, as_of_date)
);

CREATE TABLE IF NOT EXISTS news_event_clusters (
  id TEXT PRIMARY KEY,
  primary_security_id TEXT NOT NULL,
  primary_ticker TEXT NOT NULL,
  security_name TEXT NOT NULL,
  share_class_figi TEXT NOT NULL,
  country_code TEXT NOT NULL,
  english_headline TEXT NOT NULL,
  catalyst_type TEXT NOT NULL,
  sentiment_score REAL NOT NULL,
  fundamental_impact TEXT NOT NULL,
  value_factor_affected TEXT NOT NULL,
  ai_summary_bullets_json TEXT NOT NULL,
  ai_provenance_json TEXT NOT NULL,
  embedding_json TEXT,
  first_seen_at TEXT NOT NULL,
  last_updated_at TEXT NOT NULL,
  FOREIGN KEY (primary_security_id) REFERENCES securities(id)
);

CREATE TABLE IF NOT EXISTS news_source_articles (
  id TEXT PRIMARY KEY,
  cluster_id TEXT NOT NULL,
  title TEXT NOT NULL,
  short_snippet TEXT NOT NULL,
  canonical_url TEXT NOT NULL UNIQUE,
  source_domain TEXT NOT NULL,
  language TEXT NOT NULL,
  published_at TEXT NOT NULL,
  FOREIGN KEY (cluster_id) REFERENCES news_event_clusters(id)
);

CREATE TABLE IF NOT EXISTS regulatory_filings (
  id TEXT PRIMARY KEY,
  security_id TEXT NOT NULL,
  share_class_figi TEXT NOT NULL,
  primary_ticker TEXT NOT NULL,
  security_name TEXT NOT NULL,
  country_code TEXT NOT NULL,
  regime TEXT NOT NULL,
  doc_code TEXT NOT NULL,
  title TEXT NOT NULL,
  filed_at TEXT NOT NULL,
  source_url TEXT NOT NULL,
  catalyst_tag TEXT NOT NULL,
  insider_cluster_count INTEGER,
  ai_summary TEXT NOT NULL,
  ai_provenance_json TEXT NOT NULL,
  FOREIGN KEY (security_id) REFERENCES securities(id)
);

CREATE TABLE IF NOT EXISTS value_trap_reports (
  id TEXT PRIMARY KEY,
  security_id TEXT NOT NULL UNIQUE,
  thesis_status TEXT NOT NULL,
  report_json TEXT NOT NULL,
  ai_provenance_json TEXT NOT NULL,
  generated_at TEXT NOT NULL,
  FOREIGN KEY (security_id) REFERENCES securities(id)
);

CREATE TABLE IF NOT EXISTS daily_briefings (
  id TEXT PRIMARY KEY,
  scope TEXT NOT NULL,
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  key_takeaways_json TEXT NOT NULL,
  session_highlights_json TEXT NOT NULL,
  ai_provenance_json TEXT NOT NULL,
  as_of_date TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_securities_country ON securities(country_code);
CREATE INDEX IF NOT EXISTS idx_securities_sector ON securities(gics_sector);
CREATE INDEX IF NOT EXISTS idx_listings_security ON exchange_listings(security_id);
CREATE INDEX IF NOT EXISTS idx_holdings_etf ON etf_holding_snapshots(etf_ticker);
CREATE INDEX IF NOT EXISTS idx_holdings_security ON etf_holding_snapshots(security_id);
CREATE INDEX IF NOT EXISTS idx_news_security ON news_event_clusters(primary_security_id);
CREATE INDEX IF NOT EXISTS idx_news_catalyst ON news_event_clusters(catalyst_type);
CREATE INDEX IF NOT EXISTS idx_filings_security ON regulatory_filings(security_id);
CREATE INDEX IF NOT EXISTS idx_filings_regime ON regulatory_filings(regime);
