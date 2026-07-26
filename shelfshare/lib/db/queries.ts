import type { DatabaseSync, StatementSync } from "node:sqlite";
import { getDb, newId, nowIso, withTransaction } from "./index";

// ---------------------------------------------------------------------------
// Types (camelCase app-side view of the snake_case SQLite columns)
// ---------------------------------------------------------------------------

export interface User {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  credits: number;
  createdAt: string;
}

export interface Session {
  id: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
}

export interface Library {
  id: string;
  userId: string;
  name: string;
  shareToken: string;
  isPublic: boolean;
  createdAt: string;
}

export type ScanStatus = "pending" | "recognized" | "failed" | "committed";

export interface Scan {
  id: string;
  libraryId: string;
  imagePath: string;
  provider: string;
  status: ScanStatus;
  rawResponse: string | null;
  createdAt: string;
}

export type BookStatus = "private" | "lendable" | "lent_out";

export interface Book {
  id: string;
  libraryId: string;
  scanId: string | null;
  title: string;
  author: string | null;
  isbn: string | null;
  year: number | null;
  coverUrl: string | null;
  status: BookStatus;
  confidence: number;
  coverHue: number;
  spineOrder: number;
  credited: boolean;
  createdAt: string;
}

export type BorrowRequestStatus = "pending" | "accepted" | "declined" | "cancelled" | "returned";

export interface BorrowRequest {
  id: string;
  bookId: string;
  requesterId: string;
  ownerId: string;
  status: BorrowRequestStatus;
  creditsEscrowed: number;
  createdAt: string;
  updatedAt: string;
}

export interface Message {
  id: string;
  requestId: string;
  senderId: string;
  body: string;
  createdAt: string;
}

export interface CreditLedgerEntry {
  id: string;
  userId: string;
  delta: number;
  balanceAfter: number;
  reason: string;
  requestId: string | null;
  bookId: string | null;
  createdAt: string;
}

// ---------------------------------------------------------------------------
// Row mappers — node:sqlite returns plain objects keyed by column name.
// ---------------------------------------------------------------------------

type Row = Record<string, unknown>;

const toUser = (r: Row): User => ({
  id: r.id as string,
  email: r.email as string,
  name: r.name as string,
  passwordHash: r.password_hash as string,
  credits: r.credits as number,
  createdAt: r.created_at as string,
});

const toLibrary = (r: Row): Library => ({
  id: r.id as string,
  userId: r.user_id as string,
  name: r.name as string,
  shareToken: r.share_token as string,
  isPublic: Boolean(r.is_public),
  createdAt: r.created_at as string,
});

const toScan = (r: Row): Scan => ({
  id: r.id as string,
  libraryId: r.library_id as string,
  imagePath: r.image_path as string,
  provider: r.provider as string,
  status: r.status as ScanStatus,
  rawResponse: (r.raw_response as string | null) ?? null,
  createdAt: r.created_at as string,
});

const toBook = (r: Row): Book => ({
  id: r.id as string,
  libraryId: r.library_id as string,
  scanId: (r.scan_id as string | null) ?? null,
  title: r.title as string,
  author: (r.author as string | null) ?? null,
  isbn: (r.isbn as string | null) ?? null,
  year: (r.year as number | null) ?? null,
  coverUrl: (r.cover_url as string | null) ?? null,
  status: r.status as BookStatus,
  confidence: r.confidence as number,
  coverHue: r.cover_hue as number,
  spineOrder: r.spine_order as number,
  credited: Boolean(r.credited),
  createdAt: r.created_at as string,
});

const toBorrowRequest = (r: Row): BorrowRequest => ({
  id: r.id as string,
  bookId: r.book_id as string,
  requesterId: r.requester_id as string,
  ownerId: r.owner_id as string,
  status: r.status as BorrowRequestStatus,
  creditsEscrowed: r.credits_escrowed as number,
  createdAt: r.created_at as string,
  updatedAt: r.updated_at as string,
});

const toMessage = (r: Row): Message => ({
  id: r.id as string,
  requestId: r.request_id as string,
  senderId: r.sender_id as string,
  body: r.body as string,
  createdAt: r.created_at as string,
});

const toLedgerEntry = (r: Row): CreditLedgerEntry => ({
  id: r.id as string,
  userId: r.user_id as string,
  delta: r.delta as number,
  balanceAfter: r.balance_after as number,
  reason: r.reason as string,
  requestId: (r.request_id as string | null) ?? null,
  bookId: (r.book_id as string | null) ?? null,
  createdAt: r.created_at as string,
});

// ---------------------------------------------------------------------------
// Users
// ---------------------------------------------------------------------------

export function createUser(
  db: DatabaseSync,
  input: { email: string; name: string; passwordHash: string; credits: number },
): User {
  const id = newId("usr");
  const createdAt = nowIso();
  db.prepare(
    `INSERT INTO users (id, email, name, password_hash, credits, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(id, input.email.toLowerCase().trim(), input.name.trim(), input.passwordHash, input.credits, createdAt);
  return { id, email: input.email.toLowerCase().trim(), name: input.name.trim(), passwordHash: input.passwordHash, credits: input.credits, createdAt };
}

export function getUserByEmail(email: string): User | null {
  const row = getDb()
    .prepare("SELECT * FROM users WHERE email = ?")
    .get(email.toLowerCase().trim()) as Row | undefined;
  return row ? toUser(row) : null;
}

export function getUserById(id: string): User | null {
  const row = getDb().prepare("SELECT * FROM users WHERE id = ?").get(id) as Row | undefined;
  return row ? toUser(row) : null;
}

export function setUserCredits(db: DatabaseSync, userId: string, credits: number) {
  db.prepare("UPDATE users SET credits = ? WHERE id = ?").run(credits, userId);
}

// ---------------------------------------------------------------------------
// Sessions
// ---------------------------------------------------------------------------

export function createSession(userId: string, ttlMs: number): Session {
  const db = getDb();
  const id = newId("sess");
  const createdAt = nowIso();
  const expiresAt = new Date(Date.now() + ttlMs).toISOString();
  db.prepare(
    `INSERT INTO sessions (id, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)`,
  ).run(id, userId, createdAt, expiresAt);
  return { id, userId, createdAt, expiresAt };
}

export function getSessionUser(sessionId: string): User | null {
  const row = getDb()
    .prepare(
      `SELECT users.* FROM sessions
       JOIN users ON users.id = sessions.user_id
       WHERE sessions.id = ? AND sessions.expires_at > ?`,
    )
    .get(sessionId, nowIso()) as Row | undefined;
  return row ? toUser(row) : null;
}

export function deleteSession(sessionId: string) {
  getDb().prepare("DELETE FROM sessions WHERE id = ?").run(sessionId);
}

// ---------------------------------------------------------------------------
// Libraries
// ---------------------------------------------------------------------------

export function createLibrary(db: DatabaseSync, userId: string, name: string): Library {
  const id = newId("lib");
  const shareToken = newId();
  const createdAt = nowIso();
  db.prepare(
    `INSERT INTO libraries (id, user_id, name, share_token, is_public, created_at)
     VALUES (?, ?, ?, ?, 1, ?)`,
  ).run(id, userId, name, shareToken, createdAt);
  return { id, userId, name, shareToken, isPublic: true, createdAt };
}

export function getLibraryByUserId(userId: string): Library | null {
  const row = getDb().prepare("SELECT * FROM libraries WHERE user_id = ?").get(userId) as Row | undefined;
  return row ? toLibrary(row) : null;
}

export function getLibraryById(id: string): Library | null {
  const row = getDb().prepare("SELECT * FROM libraries WHERE id = ?").get(id) as Row | undefined;
  return row ? toLibrary(row) : null;
}

export function getLibraryByShareToken(token: string): Library | null {
  const row = getDb()
    .prepare("SELECT * FROM libraries WHERE share_token = ? AND is_public = 1")
    .get(token) as Row | undefined;
  return row ? toLibrary(row) : null;
}

// ---------------------------------------------------------------------------
// Scans
// ---------------------------------------------------------------------------

export function createScan(input: { libraryId: string; imagePath: string; provider: string }): Scan {
  const db = getDb();
  const id = newId("scan");
  const createdAt = nowIso();
  db.prepare(
    `INSERT INTO scans (id, library_id, image_path, provider, status, created_at)
     VALUES (?, ?, ?, ?, 'pending', ?)`,
  ).run(id, input.libraryId, input.imagePath, input.provider, createdAt);
  return { id, libraryId: input.libraryId, imagePath: input.imagePath, provider: input.provider, status: "pending", rawResponse: null, createdAt };
}

export function updateScanStatus(id: string, status: ScanStatus, rawResponse?: string) {
  getDb()
    .prepare("UPDATE scans SET status = ?, raw_response = COALESCE(?, raw_response) WHERE id = ?")
    .run(status, rawResponse ?? null, id);
}

export function getScanById(id: string): Scan | null {
  const row = getDb().prepare("SELECT * FROM scans WHERE id = ?").get(id) as Row | undefined;
  return row ? toScan(row) : null;
}

// ---------------------------------------------------------------------------
// Books
// ---------------------------------------------------------------------------

export interface NewBookInput {
  libraryId: string;
  scanId: string | null;
  title: string;
  author: string | null;
  isbn?: string | null;
  year?: number | null;
  coverUrl?: string | null;
  confidence: number;
  coverHue: number;
  spineOrder: number;
}

export function createBook(dbOrNull: DatabaseSync | null, input: NewBookInput): Book {
  const db = dbOrNull ?? getDb();
  const id = newId("bk");
  const createdAt = nowIso();
  db.prepare(
    `INSERT INTO books
       (id, library_id, scan_id, title, author, isbn, year, cover_url, status, confidence, cover_hue, spine_order, credited, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'private', ?, ?, ?, 0, ?)`,
  ).run(
    id,
    input.libraryId,
    input.scanId,
    input.title,
    input.author,
    input.isbn ?? null,
    input.year ?? null,
    input.coverUrl ?? null,
    input.confidence,
    input.coverHue,
    input.spineOrder,
    createdAt,
  );
  return {
    id,
    libraryId: input.libraryId,
    scanId: input.scanId,
    title: input.title,
    author: input.author,
    isbn: input.isbn ?? null,
    year: input.year ?? null,
    coverUrl: input.coverUrl ?? null,
    status: "private",
    confidence: input.confidence,
    coverHue: input.coverHue,
    spineOrder: input.spineOrder,
    credited: false,
    createdAt,
  };
}

export function getBookById(id: string): Book | null {
  const row = getDb().prepare("SELECT * FROM books WHERE id = ?").get(id) as Row | undefined;
  return row ? toBook(row) : null;
}

export function getBooksByScanId(scanId: string): Book[] {
  const rows = getDb()
    .prepare("SELECT * FROM books WHERE scan_id = ? ORDER BY spine_order ASC")
    .all(scanId) as Row[];
  return rows.map(toBook);
}

export function listBooksForLibrary(libraryId: string): Book[] {
  const rows = getDb()
    .prepare("SELECT * FROM books WHERE library_id = ? ORDER BY created_at DESC")
    .all(libraryId) as Row[];
  return rows.map(toBook);
}

export function listLendableBooksForLibrary(libraryId: string): Book[] {
  const rows = getDb()
    .prepare(
      `SELECT * FROM books WHERE library_id = ? AND status IN ('lendable', 'lent_out') ORDER BY title ASC`,
    )
    .all(libraryId) as Row[];
  return rows.map(toBook);
}

export function updateBookStatus(dbOrNull: DatabaseSync | null, id: string, status: BookStatus) {
  const db = dbOrNull ?? getDb();
  db.prepare("UPDATE books SET status = ? WHERE id = ?").run(status, id);
}

export function updateBookDetails(
  id: string,
  input: { title?: string; author?: string | null; status?: BookStatus },
) {
  const existing = getBookById(id);
  if (!existing) return;
  const db = getDb();
  db.prepare("UPDATE books SET title = ?, author = ?, status = ? WHERE id = ?").run(
    input.title ?? existing.title,
    input.author !== undefined ? input.author : existing.author,
    input.status ?? existing.status,
    id,
  );
}

export function deleteBook(id: string) {
  getDb().prepare("DELETE FROM books WHERE id = ?").run(id);
}

export function markBookCredited(db: DatabaseSync, id: string) {
  db.prepare("UPDATE books SET credited = 1 WHERE id = ?").run(id);
}

// ---------------------------------------------------------------------------
// Borrow requests
// ---------------------------------------------------------------------------

export function hasActiveRequest(bookId: string, requesterId: string): boolean {
  const row = getDb()
    .prepare(
      `SELECT 1 FROM borrow_requests
       WHERE book_id = ? AND requester_id = ? AND status IN ('pending', 'accepted')`,
    )
    .get(bookId, requesterId);
  return Boolean(row);
}

export function createBorrowRequest(
  db: DatabaseSync,
  input: { bookId: string; requesterId: string; ownerId: string; creditsEscrowed: number },
): BorrowRequest {
  const id = newId("req");
  const now = nowIso();
  db.prepare(
    `INSERT INTO borrow_requests
       (id, book_id, requester_id, owner_id, status, credits_escrowed, created_at, updated_at)
     VALUES (?, ?, ?, ?, 'pending', ?, ?, ?)`,
  ).run(id, input.bookId, input.requesterId, input.ownerId, input.creditsEscrowed, now, now);
  return {
    id,
    bookId: input.bookId,
    requesterId: input.requesterId,
    ownerId: input.ownerId,
    status: "pending",
    creditsEscrowed: input.creditsEscrowed,
    createdAt: now,
    updatedAt: now,
  };
}

export function getBorrowRequestById(id: string): BorrowRequest | null {
  const row = getDb().prepare("SELECT * FROM borrow_requests WHERE id = ?").get(id) as Row | undefined;
  return row ? toBorrowRequest(row) : null;
}

export function updateBorrowRequestStatus(
  db: DatabaseSync,
  id: string,
  status: BorrowRequestStatus,
) {
  db.prepare("UPDATE borrow_requests SET status = ?, updated_at = ? WHERE id = ?").run(status, nowIso(), id);
}

export interface RequestListItem extends BorrowRequest {
  bookTitle: string;
  bookCoverHue: number;
  requesterName: string;
  ownerName: string;
  lastMessageAt: string | null;
}

export function listRequestsForUser(userId: string): RequestListItem[] {
  const rows = getDb()
    .prepare(
      `SELECT br.*, b.title as book_title, b.cover_hue as book_cover_hue,
              ru.name as requester_name, ou.name as owner_name,
              (SELECT MAX(created_at) FROM messages WHERE request_id = br.id) as last_message_at
       FROM borrow_requests br
       JOIN books b ON b.id = br.book_id
       JOIN users ru ON ru.id = br.requester_id
       JOIN users ou ON ou.id = br.owner_id
       WHERE br.requester_id = ? OR br.owner_id = ?
       ORDER BY COALESCE((SELECT MAX(created_at) FROM messages WHERE request_id = br.id), br.updated_at) DESC`,
    )
    .all(userId, userId) as Row[];
  return rows.map((r) => ({
    ...toBorrowRequest(r),
    bookTitle: r.book_title as string,
    bookCoverHue: r.book_cover_hue as number,
    requesterName: r.requester_name as string,
    ownerName: r.owner_name as string,
    lastMessageAt: (r.last_message_at as string | null) ?? null,
  }));
}

// ---------------------------------------------------------------------------
// Messages
// ---------------------------------------------------------------------------

export function createMessage(input: { requestId: string; senderId: string; body: string }): Message {
  const db = getDb();
  const id = newId("msg");
  const createdAt = nowIso();
  db.prepare(
    `INSERT INTO messages (id, request_id, sender_id, body, created_at) VALUES (?, ?, ?, ?, ?)`,
  ).run(id, input.requestId, input.senderId, input.body, createdAt);
  return { id, requestId: input.requestId, senderId: input.senderId, body: input.body, createdAt };
}

export function listMessagesForRequest(requestId: string, afterId?: string): Message[] {
  let stmt: StatementSync;
  let rows: Row[];
  if (afterId) {
    stmt = getDb().prepare(
      `SELECT * FROM messages
       WHERE request_id = ?
         AND created_at > (SELECT created_at FROM messages WHERE id = ?)
       ORDER BY created_at ASC`,
    );
    rows = stmt.all(requestId, afterId) as Row[];
  } else {
    stmt = getDb().prepare("SELECT * FROM messages WHERE request_id = ? ORDER BY created_at ASC");
    rows = stmt.all(requestId) as Row[];
  }
  return rows.map(toMessage);
}

// ---------------------------------------------------------------------------
// Credit ledger
// ---------------------------------------------------------------------------

export function insertLedgerEntry(
  db: DatabaseSync,
  input: {
    userId: string;
    delta: number;
    balanceAfter: number;
    reason: string;
    requestId?: string | null;
    bookId?: string | null;
  },
): CreditLedgerEntry {
  const id = newId("ldg");
  const createdAt = nowIso();
  db.prepare(
    `INSERT INTO credit_ledger (id, user_id, delta, balance_after, reason, request_id, book_id, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(id, input.userId, input.delta, input.balanceAfter, input.reason, input.requestId ?? null, input.bookId ?? null, createdAt);
  return {
    id,
    userId: input.userId,
    delta: input.delta,
    balanceAfter: input.balanceAfter,
    reason: input.reason,
    requestId: input.requestId ?? null,
    bookId: input.bookId ?? null,
    createdAt,
  };
}

export function listLedgerForUser(userId: string): CreditLedgerEntry[] {
  const rows = getDb()
    .prepare("SELECT * FROM credit_ledger WHERE user_id = ? ORDER BY created_at DESC")
    .all(userId) as Row[];
  return rows.map(toLedgerEntry);
}

// ---------------------------------------------------------------------------
// Metadata cache (Open Library lookups, keyed by normalized title+author)
// ---------------------------------------------------------------------------

export interface CachedMetadata {
  isbn: string | null;
  coverUrl: string | null;
  year: number | null;
}

export function getCachedMetadata(queryKey: string): CachedMetadata | null {
  const row = getDb().prepare("SELECT payload FROM metadata_cache WHERE query_key = ?").get(queryKey) as
    | { payload: string }
    | undefined;
  return row ? (JSON.parse(row.payload) as CachedMetadata) : null;
}

export function setCachedMetadata(queryKey: string, metadata: CachedMetadata) {
  getDb()
    .prepare(
      `INSERT INTO metadata_cache (query_key, payload, fetched_at) VALUES (?, ?, ?)
       ON CONFLICT(query_key) DO UPDATE SET payload = excluded.payload, fetched_at = excluded.fetched_at`,
    )
    .run(queryKey, JSON.stringify(metadata), nowIso());
}

// ---------------------------------------------------------------------------
// Browse — all lendable books across all users (public discovery)
// ---------------------------------------------------------------------------

export interface BrowsableBook {
  id: string;
  title: string;
  author: string | null;
  coverUrl: string | null;
  coverHue: number;
  status: BookStatus;
  ownerName: string;
  ownerPostcode: string | null;
  libraryShareToken: string;
}

export function listAllLendableBooks(excludeUserId?: string): BrowsableBook[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT b.id, b.title, b.author, b.cover_url, b.cover_hue, b.status,
              u.name AS owner_name, l.share_token AS library_share_token
       FROM books b
       JOIN libraries l ON l.id = b.library_id AND l.is_public = 1
       JOIN users u ON u.id = l.user_id
       WHERE b.status IN ('lendable', 'lent_out')
         ${excludeUserId ? "AND l.user_id != ?" : ""}
       ORDER BY b.title ASC`,
    )
    .all(...(excludeUserId ? [excludeUserId] : [])) as Row[];
  return rows.map((r) => ({
    id: r.id as string,
    title: r.title as string,
    author: (r.author as string | null) ?? null,
    coverUrl: (r.cover_url as string | null) ?? null,
    coverHue: r.cover_hue as number,
    status: r.status as BookStatus,
    ownerName: r.owner_name as string,
    ownerPostcode: null,
    libraryShareToken: r.library_share_token as string,
  }));
}

export { withTransaction };
