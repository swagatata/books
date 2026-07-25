import { DatabaseSync } from "node:sqlite";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";

// node:sqlite (DatabaseSync) is a built-in Node 22+ driver — no native
// module to compile, which matters in sandboxes where prebuilt binaries
// (e.g. better-sqlite3's GitHub-release downloads) aren't reachable.
// It's still flagged experimental upstream; the warning is expected.

declare global {
  var __shelfshareDb: DatabaseSync | undefined;
}

/** Read lazily (not as a module-level const) so tests can set
 * SHELFSHARE_DB_PATH before the first `getDb()` call and get real
 * per-file isolation — ESM import hoisting means a module-level const
 * here would capture the env var before a test file's own top-level
 * `process.env.SHELFSHARE_DB_PATH = ...` assignment ever ran. */
function resolveDbPath(): string {
  return process.env.SHELFSHARE_DB_PATH ?? path.join(process.cwd(), "data", "shelfshare.db");
}

function openDatabase(): DatabaseSync {
  const DB_PATH = resolveDbPath();
  mkdirSync(path.dirname(DB_PATH), { recursive: true });
  const db = new DatabaseSync(DB_PATH);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");
  applySchema(db);
  return db;
}

function applySchema(db: DatabaseSync) {
  const schemaPath = path.join(process.cwd(), "lib", "db", "schema.sql");
  const schema = readFileSync(schemaPath, "utf8");
  db.exec(schema);
}

/**
 * Singleton connection, cached on `globalThis` so Next.js dev-mode module
 * reloads (and multiple route handlers within one process) share a single
 * SQLite handle instead of opening the file repeatedly.
 */
export function getDb(): DatabaseSync {
  if (!globalThis.__shelfshareDb) {
    globalThis.__shelfshareDb = openDatabase();
  }
  return globalThis.__shelfshareDb;
}

/** Run `fn` inside a SQLite transaction, rolling back if it throws. */
export function withTransaction<T>(fn: (db: DatabaseSync) => T): T {
  const db = getDb();
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn(db);
    db.exec("COMMIT");
    return result;
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

/** URL-safe random id. 16 bytes -> 22 base64url chars, no padding. */
export function newId(prefix?: string): string {
  const id = randomBytes(16).toString("base64url");
  return prefix ? `${prefix}_${id}` : id;
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function ensureDataDirs() {
  const uploadsDir = path.join(process.cwd(), "public", "uploads");
  if (!existsSync(uploadsDir)) mkdirSync(uploadsDir, { recursive: true });
}
