import { getCachedMetadata, setCachedMetadata, type CachedMetadata } from "@/lib/db/queries";

const LOOKUP_TIMEOUT_MS = 5000;

interface OpenLibraryDoc {
  isbn?: string[];
  cover_i?: number;
  first_publish_year?: number;
}

interface OpenLibrarySearchResponse {
  docs?: OpenLibraryDoc[];
}

function isEnabled(): boolean {
  return process.env.ENABLE_METADATA_ENRICHMENT !== "false";
}

function queryKeyFor(title: string, author: string | null): string {
  return `${title.trim().toLowerCase()}|${(author ?? "").trim().toLowerCase()}`;
}

function docToMetadata(doc: OpenLibraryDoc | undefined): CachedMetadata {
  if (!doc) return { isbn: null, coverUrl: null, year: null };
  return {
    isbn: doc.isbn?.[0] ?? null,
    coverUrl: doc.cover_i ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg` : null,
    year: doc.first_publish_year ?? null,
  };
}

/**
 * Best-effort ISBN/cover/year lookup against the free Open Library search
 * API. Never throws — a network failure, timeout, or no-match just means no
 * enrichment, so a scan never fails or slows down because of this.
 */
export async function lookupBookMetadata(title: string, author: string | null): Promise<CachedMetadata> {
  const queryKey = queryKeyFor(title, author);
  const cached = getCachedMetadata(queryKey);
  if (cached) return cached;

  if (!isEnabled()) return { isbn: null, coverUrl: null, year: null };

  const params = new URLSearchParams({
    title,
    limit: "1",
    fields: "isbn,cover_i,first_publish_year",
  });
  if (author) params.set("author", author);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), LOOKUP_TIMEOUT_MS);

  try {
    const res = await fetch(`https://openlibrary.org/search.json?${params}`, { signal: controller.signal });
    if (!res.ok) throw new Error(`Open Library returned ${res.status}`);
    const body = (await res.json()) as OpenLibrarySearchResponse;
    const metadata = docToMetadata(body.docs?.[0]);
    // Cache genuine no-match results too — otherwise every future scan
    // re-hits Open Library for an obscure title that will never resolve.
    // A failed request (below) is NOT cached, so transient errors retry.
    setCachedMetadata(queryKey, metadata);
    return metadata;
  } catch (err) {
    console.warn("Open Library lookup failed, skipping enrichment", err);
    return { isbn: null, coverUrl: null, year: null };
  } finally {
    clearTimeout(timeout);
  }
}
