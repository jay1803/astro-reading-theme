-- Posts the owner marked as read (collapsed in the home feed). Unmarking deletes the row.
CREATE TABLE IF NOT EXISTS reads (
  slug    TEXT PRIMARY KEY,
  read_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
