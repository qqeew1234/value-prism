-- Value Prism D1 Migration 0002: Batch Sync Orchestration Audit Table

CREATE TABLE IF NOT EXISTS sync_runs (
  id TEXT PRIMARY KEY,
  trigger_source TEXT NOT NULL,
  status TEXT NOT NULL,
  started_at TEXT NOT NULL,
  completed_at TEXT NOT NULL,
  fx_updated INTEGER NOT NULL DEFAULT 0,
  quotes_updated INTEGER NOT NULL DEFAULT 0,
  news_ingested INTEGER NOT NULL DEFAULT 0,
  news_gated_out INTEGER NOT NULL DEFAULT 0,
  news_clusters_upserted INTEGER NOT NULL DEFAULT 0,
  filings_upserted INTEGER NOT NULL DEFAULT 0,
  briefings_updated INTEGER NOT NULL DEFAULT 0,
  reports_refreshed INTEGER NOT NULL DEFAULT 0,
  allowlist_rejected INTEGER NOT NULL DEFAULT 0,
  step_summary_json TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sync_runs_started ON sync_runs(started_at DESC);
