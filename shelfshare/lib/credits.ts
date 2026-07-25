import type { DatabaseSync } from "node:sqlite";
import { withTransaction } from "@/lib/db";
import {
  createBorrowRequest,
  createMessage,
  getBookById,
  getBorrowRequestById,
  getLibraryById,
  getUserById,
  hasActiveRequest,
  insertLedgerEntry,
  markBookCredited,
  setUserCredits,
  updateBookStatus,
  updateBorrowRequestStatus,
  type BorrowRequest,
  type User,
} from "@/lib/db/queries";

/** Credit granted immediately on signup. */
export const SIGNUP_GRANT = 3;
/** Credit earned the first time a given book is marked lendable. */
export const LISTING_CREDIT = 1;
/** Ceiling on total credits a user can earn from listing books (anti-abuse). */
export const LISTING_CREDIT_CAP = 10;
/** Credits a borrow request costs, escrowed on request and settled on return. */
export const BORROW_COST = 1;

export class BorrowError extends Error {}

// ---------------------------------------------------------------------------
// Signup + listing bonuses
// ---------------------------------------------------------------------------

export function grantSignupCredits(db: DatabaseSync, userId: string): User {
  setUserCredits(db, userId, SIGNUP_GRANT);
  insertLedgerEntry(db, {
    userId,
    delta: SIGNUP_GRANT,
    balanceAfter: SIGNUP_GRANT,
    reason: "signup_bonus",
  });
  return getUserById(userId)!;
}

function countListingBonuses(db: DatabaseSync, userId: string): number {
  const row = db
    .prepare("SELECT COUNT(*) as n FROM credit_ledger WHERE user_id = ? AND reason = 'list_bonus'")
    .get(userId) as { n: number };
  return row.n;
}

/** Toggle a book between `private` and `lendable`, awarding the one-time listing bonus. */
export function setBookLendable(ownerId: string, bookId: string, makeLendable: boolean): void {
  const book = getBookById(bookId);
  if (!book) throw new BorrowError("Book not found.");
  const library = getLibraryById(book.libraryId);
  if (!library || library.userId !== ownerId) throw new BorrowError("You don't own this book.");
  if (book.status === "lent_out") {
    throw new BorrowError("This book is currently lent out and can't be relisted yet.");
  }

  withTransaction((db) => {
    updateBookStatus(db, bookId, makeLendable ? "lendable" : "private");

    if (makeLendable && !book.credited) {
      const already = countListingBonuses(db, ownerId);
      if (already < LISTING_CREDIT_CAP) {
        const owner = getUserById(ownerId)!;
        const newBalance = owner.credits + LISTING_CREDIT;
        setUserCredits(db, ownerId, newBalance);
        insertLedgerEntry(db, {
          userId: ownerId,
          delta: LISTING_CREDIT,
          balanceAfter: newBalance,
          reason: "list_bonus",
          bookId,
        });
      }
      // Idempotent per book regardless of whether the cap was hit — a book
      // only ever gets one shot at the bonus, even if toggled on/off later.
      markBookCredited(db, bookId);
    }
  });
}

// ---------------------------------------------------------------------------
// Borrow lifecycle
// ---------------------------------------------------------------------------

export function requestBorrow(
  requesterId: string,
  bookId: string,
  openingMessage?: string,
): BorrowRequest {
  const book = getBookById(bookId);
  if (!book) throw new BorrowError("Book not found.");
  if (book.status !== "lendable") throw new BorrowError("This book isn't available to borrow right now.");

  const library = getLibraryById(book.libraryId);
  if (!library) throw new BorrowError("Book not found.");
  if (library.userId === requesterId) throw new BorrowError("You can't borrow your own book.");

  if (hasActiveRequest(bookId, requesterId)) {
    throw new BorrowError("You already have an active request for this book.");
  }

  const requester = getUserById(requesterId);
  if (!requester) throw new BorrowError("Sign in to request a borrow.");
  if (requester.credits < BORROW_COST) {
    throw new BorrowError(
      `You need at least ${BORROW_COST} credit to request a borrow. Mark one of your own books lendable to earn one.`,
    );
  }

  return withTransaction((db) => {
    const request = createBorrowRequest(db, {
      bookId,
      requesterId,
      ownerId: library.userId,
      creditsEscrowed: BORROW_COST,
    });
    updateBookStatus(db, bookId, "lent_out");

    const newBalance = requester.credits - BORROW_COST;
    setUserCredits(db, requesterId, newBalance);
    insertLedgerEntry(db, {
      userId: requesterId,
      delta: -BORROW_COST,
      balanceAfter: newBalance,
      reason: "borrow_escrow",
      requestId: request.id,
      bookId,
    });

    if (openingMessage?.trim()) {
      createMessage({ requestId: request.id, senderId: requesterId, body: openingMessage.trim() });
    }

    return request;
  });
}

function refundEscrow(db: DatabaseSync, request: BorrowRequest, reason: string) {
  const requester = getUserById(request.requesterId)!;
  const newBalance = requester.credits + request.creditsEscrowed;
  setUserCredits(db, request.requesterId, newBalance);
  insertLedgerEntry(db, {
    userId: request.requesterId,
    delta: request.creditsEscrowed,
    balanceAfter: newBalance,
    reason,
    requestId: request.id,
    bookId: request.bookId,
  });
}

export function acceptRequest(ownerId: string, requestId: string): BorrowRequest {
  const request = getBorrowRequestById(requestId);
  if (!request) throw new BorrowError("Request not found.");
  if (request.ownerId !== ownerId) throw new BorrowError("You don't own this book.");
  if (request.status !== "pending") throw new BorrowError("This request was already handled.");

  return withTransaction((db) => {
    updateBorrowRequestStatus(db, requestId, "accepted");
    return getBorrowRequestById(requestId)!;
  });
}

export function declineRequest(ownerId: string, requestId: string): BorrowRequest {
  const request = getBorrowRequestById(requestId);
  if (!request) throw new BorrowError("Request not found.");
  if (request.ownerId !== ownerId) throw new BorrowError("You don't own this book.");
  if (request.status !== "pending") throw new BorrowError("This request was already handled.");

  return withTransaction((db) => {
    updateBorrowRequestStatus(db, requestId, "declined");
    updateBookStatus(db, request.bookId, "lendable");
    refundEscrow(db, request, "borrow_declined_refund");
    return getBorrowRequestById(requestId)!;
  });
}

export function cancelRequest(requesterId: string, requestId: string): BorrowRequest {
  const request = getBorrowRequestById(requestId);
  if (!request) throw new BorrowError("Request not found.");
  if (request.requesterId !== requesterId) throw new BorrowError("This isn't your request.");
  if (request.status !== "pending") throw new BorrowError("Only a pending request can be cancelled.");

  return withTransaction((db) => {
    updateBorrowRequestStatus(db, requestId, "cancelled");
    updateBookStatus(db, request.bookId, "lendable");
    refundEscrow(db, request, "borrow_cancelled_refund");
    return getBorrowRequestById(requestId)!;
  });
}

export function markReturned(ownerId: string, requestId: string): BorrowRequest {
  const request = getBorrowRequestById(requestId);
  if (!request) throw new BorrowError("Request not found.");
  if (request.ownerId !== ownerId) throw new BorrowError("You don't own this book.");
  if (request.status !== "accepted") throw new BorrowError("This request isn't an active loan.");

  return withTransaction((db) => {
    updateBorrowRequestStatus(db, requestId, "returned");
    updateBookStatus(db, request.bookId, "lendable");

    const owner = getUserById(ownerId)!;
    const newBalance = owner.credits + request.creditsEscrowed;
    setUserCredits(db, ownerId, newBalance);
    insertLedgerEntry(db, {
      userId: ownerId,
      delta: request.creditsEscrowed,
      balanceAfter: newBalance,
      reason: "lend_payout",
      requestId: request.id,
      bookId: request.bookId,
    });

    return getBorrowRequestById(requestId)!;
  });
}
