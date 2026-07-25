import { defineConfig, devices } from "@playwright/test";
import { rmSync } from "node:fs";
import path from "node:path";

/**
 * End-to-end config for Shelfshare.
 *
 * `npm run test:e2e` is meant to work standalone: Playwright boots its own
 * `next dev` on a dedicated port against a throwaway SQLite file, so a run
 * never touches (or races) the developer's real data/shelfshare.db.
 */

const PORT = 3400;
// `localhost` (not 127.0.0.1) on purpose: lib/share.ts derives the public
// share link's scheme from the Host header and only assumes http:// for
// localhost, so an IP-literal baseURL would produce https:// share links
// that this (plain-http) dev server can't serve.
const BASE_URL = `http://localhost:${PORT}`;

// Test-only database. `data/*.db` and `data/*.db-*` are already gitignored,
// so neither this file nor its WAL/SHM siblings can be committed by accident.
const DB_PATH = path.join(process.cwd(), "data", "e2e-test.db");

// Start every run from an empty database — the flow spec asserts on exact
// credit balances, which only hold for freshly created accounts.
for (const suffix of ["", "-wal", "-shm"]) {
  rmSync(DB_PATH + suffix, { force: true });
}

// Playwright's own browser download is disabled in this sandbox; point the
// launcher at the Chromium revision that is already installed under
// PLAYWRIGHT_BROWSERS_PATH (/opt/pw-browsers).
const CHROMIUM_EXECUTABLE =
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ??
  "/opt/pw-browsers/chromium-1194/chrome-linux/chrome";

export default defineConfig({
  testDir: "./test/e2e",
  // The full two-user flow drives a dev server (first-hit compiles) and waits
  // on a 5s chat poll, so it needs considerably more than the 30s default.
  timeout: 240_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  // A single shared SQLite file + a single dev server: workers must not
  // interleave, and a retry would inherit the previous attempt's rows.
  workers: 1,
  retries: 0,
  forbidOnly: Boolean(process.env.CI),
  reporter: [["list"]],

  use: {
    baseURL: BASE_URL,
    // Shelfshare is mobile-first; its layout breakpoint work assumes a
    // ~390px-wide phone (below Tailwind's `sm`), so exercise that viewport.
    ...devices["iPhone 14"],
    browserName: "chromium",
    launchOptions: { executablePath: CHROMIUM_EXECUTABLE },
    actionTimeout: 20_000,
    navigationTimeout: 60_000,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },

  projects: [{ name: "mobile-chromium" }],

  webServer: {
    command: `npm run dev -- --port ${PORT}`,
    url: BASE_URL,
    // Always boot a fresh server: a reused one might be pointed at the
    // developer's real database rather than the throwaway test one.
    reuseExistingServer: false,
    timeout: 180_000,
    stdout: "pipe",
    stderr: "pipe",
    env: {
      SHELFSHARE_DB_PATH: DB_PATH,
      // Pin the offline, deterministic recognizer instead of relying on
      // ANTHROPIC_API_KEY simply happening to be unset.
      BOOK_VISION_PROVIDER: "mock",
      NODE_ENV: "development",
    },
  },
});
