import { after, afterEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { cleanupTestDb, setupIsolatedTestDb } from "./helpers";

const dbPath = setupIsolatedTestDb();

const { getCachedMetadata } = await import("@/lib/db/queries");
const { lookupBookMetadata } = await import("@/lib/metadata");

const originalFetch = globalThis.fetch;
const originalFlag = process.env.ENABLE_METADATA_ENRICHMENT;

function stubFetch(handler: typeof fetch) {
  globalThis.fetch = handler as typeof fetch;
}

function jsonResponse(body: unknown, ok = true, status = 200): Response {
  return {
    ok,
    status,
    json: async () => body,
  } as Response;
}

describe("lookupBookMetadata", () => {
  afterEach(() => {
    globalThis.fetch = originalFetch;
    if (originalFlag === undefined) delete process.env.ENABLE_METADATA_ENRICHMENT;
    else process.env.ENABLE_METADATA_ENRICHMENT = originalFlag;
  });

  after(() => cleanupTestDb(dbPath));

  test("returns and caches a match from Open Library", async () => {
    let calls = 0;
    stubFetch(async () => {
      calls++;
      return jsonResponse({ docs: [{ isbn: ["9780000000001"], cover_i: 12345, first_publish_year: 1999 }] });
    });

    const result = await lookupBookMetadata("Some Novel", "Some Author");
    assert.deepEqual(result, {
      isbn: "9780000000001",
      coverUrl: "https://covers.openlibrary.org/b/id/12345-L.jpg",
      year: 1999,
    });
    assert.equal(calls, 1);

    const cached = getCachedMetadata("some novel|some author");
    assert.deepEqual(cached, result);
  });

  test("caches genuine no-match results without repeat network calls", async () => {
    let calls = 0;
    stubFetch(async () => {
      calls++;
      return jsonResponse({ docs: [] });
    });

    const first = await lookupBookMetadata("Totally Obscure Title", null);
    assert.deepEqual(first, { isbn: null, coverUrl: null, year: null });
    assert.equal(calls, 1);

    const second = await lookupBookMetadata("Totally Obscure Title", null);
    assert.deepEqual(second, { isbn: null, coverUrl: null, year: null });
    assert.equal(calls, 1, "second lookup should hit the cache, not the network");
  });

  test("does not cache a failed request, so it can be retried later", async () => {
    stubFetch(async () => {
      throw new Error("network down");
    });
    const result = await lookupBookMetadata("Retry Me Title", "Some Author");
    assert.deepEqual(result, { isbn: null, coverUrl: null, year: null });
    assert.equal(getCachedMetadata("retry me title|some author"), null);
  });

  test("normalizes title/author case and whitespace to the same cache key", async () => {
    let calls = 0;
    stubFetch(async () => {
      calls++;
      return jsonResponse({ docs: [{ isbn: ["1"], cover_i: 1, first_publish_year: 2000 }] });
    });

    await lookupBookMetadata("  The Book  ", "  Jane Doe ");
    await lookupBookMetadata("THE BOOK", "jane doe");
    assert.equal(calls, 1, "differently-cased/spaced queries should share one cache entry");
  });

  test("skips the network entirely when enrichment is disabled", async () => {
    process.env.ENABLE_METADATA_ENRICHMENT = "false";
    stubFetch(async () => {
      throw new Error("should never be called");
    });
    const result = await lookupBookMetadata("Disabled Feature Title", null);
    assert.deepEqual(result, { isbn: null, coverUrl: null, year: null });
  });
});
