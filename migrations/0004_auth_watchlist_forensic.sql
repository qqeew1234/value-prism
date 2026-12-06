-- Value Prism D1 Migration 0004: Users, Watchlist & Tier 3 Forensic Audits

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  tier TEXT NOT NULL CHECK (tier IN ('free', 'pro')),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS watchlist_items (
  user_id TEXT NOT NULL,
  security_id TEXT NOT NULL,
  share_class_figi TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, security_id),
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (security_id) REFERENCES securities(id)
);

CREATE TABLE IF NOT EXISTS forensic_audits (
  id TEXT PRIMARY KEY,
  security_id TEXT NOT NULL,
  model_id TEXT NOT NULL,
  thesis_status TEXT NOT NULL,
  report_json TEXT NOT NULL,
  ai_provenance_json TEXT NOT NULL,
  generated_at TEXT NOT NULL,
  FOREIGN KEY (security_id) REFERENCES securities(id)
);

CREATE INDEX IF NOT EXISTS idx_watchlist_user ON watchlist_items(user_id);
CREATE INDEX IF NOT EXISTS idx_forensic_security ON forensic_audits(security_id, generated_at DESC);
