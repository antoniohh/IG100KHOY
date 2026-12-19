-- Esquema SQLite de IG100K HOY (Slim 4 + Eloquent)

CREATE TABLE IF NOT EXISTS snapshots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    followers INTEGER NOT NULL,
    following_count INTEGER NULL,
    posts INTEGER NULL,
    username TEXT NOT NULL,
    full_name TEXT NULL,
    biography TEXT NULL,
    profile_pic_url TEXT NULL,
    is_verified INTEGER NOT NULL DEFAULT 0,
    source TEXT NOT NULL DEFAULT 'instagram_html',
    fetched_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_snapshots_fetched_at ON snapshots(fetched_at);

CREATE TABLE IF NOT EXISTS fetch_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    started_at TEXT NOT NULL,
    finished_at TEXT NOT NULL,
    ok INTEGER NOT NULL,
    source TEXT NULL,
    http_status INTEGER NULL,
    error TEXT NULL,
    duration_ms INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NULL,
    updated_at TEXT NOT NULL
);

INSERT OR IGNORE INTO settings (key, value, updated_at)
VALUES ('celebration_override', 'auto', datetime('now'));
