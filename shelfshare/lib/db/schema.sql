-- Shelfshare schema. Applied by scripts/migrate.ts via node:sqlite.
-- SQLite, so booleans are 0/1 integers and timestamps are ISO-8601 strings
-- (TEXT) produced by the application — never SQLite's own CURRENT_TIMESTAMP,
-- so the app controls the clock and it's trivially fakeable in tests.

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  credits       INTEGER NOT NULL DEFAULT 0,
  created_at    TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS libraries (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  share_token TEXT NOT NULL UNIQUE,
  is_public   INTEGER NOT NULL DEFAULT 1,
  created_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_libraries_user ON libraries(user_id);

CREATE TABLE IF NOT EXISTS scans (
  id            TEXT PRIMARY KEY,
  library_id    TEXT NOT NULL REFERENCES libraries(id) ON DELETE CASCADE,
  image_path    TEXT NOT NULL,
  provider      TEXT NOT NULL,
  status        TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','recognized','failed','committed')),
  raw_response  TEXT,
  created_at    TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_scans_library ON scans(library_id);

CREATE TABLE IF NOT EXISTS books (
  id          TEXT PRIMARY KEY,
  library_id  TEXT NOT NULL REFERENCES libraries(id) ON DELETE CASCADE,
  scan_id     TEXT REFERENCES scans(id) ON DELETE SET NULL,
  title       TEXT NOT NULL,
  author      TEXT,
  isbn        TEXT,
  year        INTEGER,
  cover_url   TEXT,
  status      TEXT NOT NULL DEFAULT 'private' CHECK (status IN ('private','lendable','lent_out')),
  confidence  REAL NOT NULL DEFAULT 1.0,
  cover_hue   INTEGER NOT NULL DEFAULT 210,
  spine_order INTEGER NOT NULL DEFAULT 0,
  credited    INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_books_library ON books(library_id);
CREATE INDEX IF NOT EXISTS idx_books_status ON books(library_id, status);

CREATE TABLE IF NOT EXISTS borrow_requests (
  id               TEXT PRIMARY KEY,
  book_id          TEXT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  requester_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  owner_id         TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status           TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','declined','cancelled','returned')),
  credits_escrowed INTEGER NOT NULL DEFAULT 0,
  created_at       TEXT NOT NULL,
  updated_at       TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_requests_book ON borrow_requests(book_id);
CREATE INDEX IF NOT EXISTS idx_requests_requester ON borrow_requests(requester_id);
CREATE INDEX IF NOT EXISTS idx_requests_owner ON borrow_requests(owner_id);
-- Enforced in application code (lib/credits.ts) rather than a partial unique
-- index, because SQLite partial-unique-on-status can't express "one pending
-- request per (book, requester)" cleanly alongside historical rows.

CREATE TABLE IF NOT EXISTS messages (
  id         TEXT PRIMARY KEY,
  request_id TEXT NOT NULL REFERENCES borrow_requests(id) ON DELETE CASCADE,
  sender_id  TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body       TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_messages_request ON messages(request_id, created_at);

CREATE TABLE IF NOT EXISTS credit_ledger (
  id            TEXT PRIMARY KEY,
  user_id       TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  delta         INTEGER NOT NULL,
  balance_after INTEGER NOT NULL,
  reason        TEXT NOT NULL,
  request_id    TEXT REFERENCES borrow_requests(id) ON DELETE SET NULL,
  book_id       TEXT REFERENCES books(id) ON DELETE SET NULL,
  created_at    TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ledger_user ON credit_ledger(user_id, created_at);

CREATE TABLE IF NOT EXISTS metadata_cache (
  query_key  TEXT PRIMARY KEY,
  payload    TEXT NOT NULL,
  fetched_at TEXT NOT NULL
);
