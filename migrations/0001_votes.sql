-- 👍/👎 feedback on reading posts, consumed by the Feedbin triage agent.
-- vote: 1 = like, -1 = dislike. Un-voting deletes the row.
CREATE TABLE IF NOT EXISTS votes (
  slug        TEXT PRIMARY KEY,
  vote        INTEGER NOT NULL CHECK (vote IN (1, -1)),
  reason      TEXT,
  title       TEXT,
  source      TEXT,
  domain      TEXT,
  author      TEXT,
  category    TEXT,
  description TEXT,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  updated_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
CREATE INDEX IF NOT EXISTS votes_updated ON votes (updated_at);
