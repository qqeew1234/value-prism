-- Value Prism D1 Migration 0005: daily_briefings single-live-row integrity
--
-- DEFECT BEING FIXED: 0001 created daily_briefings with no PRIMARY KEY / UNIQUE constraint,
-- while bootstrap.ts declares `id TEXT PRIMARY KEY`. Whichever ran first won; in production the
-- migrations run first, so every `INSERT OR REPLACE` (constant id 'brief-global-rotation') appended
-- a duplicate row instead of replacing, and getGlobalBriefing's `LIMIT 1` (no ORDER BY) returned an
-- arbitrary, potentially stale briefing.
--
-- The live-briefing model is one row per scope (the daily pipeline overwrites the same briefing id),
-- so: (1) collapse existing duplicates keeping the most recently inserted row per scope, then
-- (2) enforce one row per scope with a UNIQUE index, which also makes INSERT OR REPLACE conflict
-- on either the id PK (bootstrap-created DBs) or this index (migration-created DBs).

DELETE FROM daily_briefings
WHERE rowid NOT IN (
  SELECT MAX(rowid) FROM daily_briefings GROUP BY scope
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_daily_briefings_scope ON daily_briefings(scope);
