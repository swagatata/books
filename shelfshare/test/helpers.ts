import { randomUUID } from "node:crypto";
import { rmSync } from "node:fs";
import path from "node:path";
import os from "node:os";

/**
 * Points the app at a throwaway SQLite file before any DB module is used.
 * Must be called at the very top of a test file's module body (before any
 * `import ... from "@/lib/..."` that transitively touches lib/db) — see the
 * comment in lib/db/index.ts on why this has to run before `getDb()`'s
 * first call, not merely before the test bodies.
 */
export function setupIsolatedTestDb(): string {
  const dbPath = path.join(os.tmpdir(), `shelfshare-test-${randomUUID()}.db`);
  process.env.SHELFSHARE_DB_PATH = dbPath;
  return dbPath;
}

export function cleanupTestDb(dbPath: string) {
  for (const suffix of ["", "-wal", "-shm", "-journal"]) {
    rmSync(dbPath + suffix, { force: true });
  }
}

export function uniqueEmail(label: string): string {
  return `${label}_${randomUUID()}@example.test`;
}
