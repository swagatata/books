/**
 * Applies lib/db/schema.sql to the configured SQLite database. Safe to run
 * repeatedly — every statement in the schema is `CREATE ... IF NOT EXISTS`.
 * `getDb()` also applies the schema lazily on first connection, so this
 * script is mainly for explicit "set up my database" invocations (fresh
 * clones, CI) rather than something the app depends on at runtime.
 */
import { getDb } from "../lib/db/index";

const db = getDb();
const tables = db
  .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
  .all() as { name: string }[];

console.log(`Migrated. Tables: ${tables.map((t) => t.name).join(", ")}`);
