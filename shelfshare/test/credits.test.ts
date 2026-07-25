import { after, describe, test } from "node:test";
import assert from "node:assert/strict";
import { cleanupTestDb, uniqueEmail, setupIsolatedTestDb } from "./helpers";

const dbPath = setupIsolatedTestDb();

const { withTransaction } = await import("@/lib/db");
const {
  createBook,
  createLibrary,
  createUser,
  getBookById,
  getLibraryByUserId,
  getUserById,
  listLedgerForUser,
} = await import("@/lib/db/queries");
const {
  acceptRequest,
  BorrowError,
  cancelRequest,
  declineRequest,
  grantSignupCredits,
  LISTING_CREDIT_CAP,
  markReturned,
  requestBorrow,
  setBookLendable,
  SIGNUP_GRANT,
} = await import("@/lib/credits");

/** Mirrors lib/auth.ts's signUp(): create the user at 0, then grant the
 * signup bonus through the credit engine so it lands in the ledger too —
 * setting `credits` directly on insert would leave the ledger's running
 * sum permanently out of sync with the live balance. */
function makeUser(name: string) {
  return withTransaction((db) => {
    const user = createUser(db, { email: uniqueEmail(name), name, passwordHash: "x", credits: 0 });
    const library = createLibrary(db, user.id, `${name}'s library`);
    const credited = grantSignupCredits(db, user.id);
    return { user: credited, library };
  });
}

function makeBook(libraryId: string, title = "Test Book") {
  return createBook(null, {
    libraryId,
    scanId: null,
    title,
    author: "Some Author",
    confidence: 0.9,
    coverHue: 100,
    spineOrder: 0,
  });
}

/** The ledger's running balance must always match the user's stored credits —
 * this is the core financial-integrity invariant of the whole system. */
function assertLedgerConsistent(userId: string) {
  const user = getUserById(userId)!;
  const ledger = listLedgerForUser(userId);
  if (ledger.length === 0) {
    assert.equal(user.credits, 0, "no ledger entries but nonzero balance");
    return;
  }
  // listLedgerForUser orders newest-first; the most recent entry's
  // balanceAfter must equal the live balance, and the ledger's own deltas
  // must sum to that same balance from zero.
  assert.equal(ledger[0]!.balanceAfter, user.credits, "latest ledger row doesn't match live balance");
  const summed = ledger.reduce((acc, e) => acc + e.delta, 0);
  assert.equal(summed, user.credits, "sum of ledger deltas doesn't match live balance");
}

describe("credits: signup + listing bonus", () => {
  test("signup grants the welcome bonus", () => {
    const { user } = makeUser("Alice");
    assert.equal(user.credits, SIGNUP_GRANT);
    assertLedgerConsistent(user.id);
  });

  test("marking a book lendable earns +1, once per book", () => {
    const { user, library } = makeUser("Bob");
    const book = makeBook(library.id);

    setBookLendable(user.id, book.id, true);
    let updated = getUserById(user.id)!;
    assert.equal(updated.credits, SIGNUP_GRANT + 1);
    assert.equal(getBookById(book.id)!.status, "lendable");

    // toggling off and back on must NOT re-earn the bonus for this book
    setBookLendable(user.id, book.id, false);
    setBookLendable(user.id, book.id, true);
    updated = getUserById(user.id)!;
    assert.equal(updated.credits, SIGNUP_GRANT + 1, "book should only ever earn its bonus once");
    assertLedgerConsistent(user.id);
  });

  test("listing bonus is capped in total, independent of book count", () => {
    const { user, library } = makeUser("Carol");
    for (let i = 0; i < LISTING_CREDIT_CAP + 5; i++) {
      const book = makeBook(library.id, `Book ${i}`);
      setBookLendable(user.id, book.id, true);
    }
    const updated = getUserById(user.id)!;
    assert.equal(updated.credits, SIGNUP_GRANT + LISTING_CREDIT_CAP);
    assertLedgerConsistent(user.id);
  });

  test("can't mark someone else's book lendable", () => {
    const { library } = makeUser("Dana");
    const intruder = makeUser("Eve");
    const book = makeBook(library.id);
    assert.throws(() => setBookLendable(intruder.user.id, book.id, true), BorrowError);
  });
});

describe("credits: borrow lifecycle", () => {
  test("request escrows a credit; return pays it out to the lender", () => {
    const owner = makeUser("Owner1");
    const borrower = makeUser("Borrower1");
    const book = makeBook(owner.library.id);
    setBookLendable(owner.user.id, book.id, true);

    const ownerAfterListing = getUserById(owner.user.id)!.credits; // 3 + 1

    const req = requestBorrow(borrower.user.id, book.id, "Can I borrow this?");
    assert.equal(req.status, "pending");
    assert.equal(getBookById(book.id)!.status, "lent_out");
    assert.equal(getUserById(borrower.user.id)!.credits, SIGNUP_GRANT - 1);
    assertLedgerConsistent(borrower.user.id);

    acceptRequest(owner.user.id, req.id);
    assert.equal(getUserById(owner.user.id)!.credits, ownerAfterListing, "accept alone shouldn't move credits");

    markReturned(owner.user.id, req.id);
    assert.equal(getBookById(book.id)!.status, "lendable", "book should be lendable again after return");
    assert.equal(getUserById(owner.user.id)!.credits, ownerAfterListing + 1, "owner should be paid on return");
    assert.equal(getUserById(borrower.user.id)!.credits, SIGNUP_GRANT - 1, "borrower isn't refunded on a completed loan");
    assertLedgerConsistent(owner.user.id);
    assertLedgerConsistent(borrower.user.id);
  });

  test("decline refunds the requester and frees the book", () => {
    const owner = makeUser("Owner2");
    const borrower = makeUser("Borrower2");
    const book = makeBook(owner.library.id);
    setBookLendable(owner.user.id, book.id, true);

    const req = requestBorrow(borrower.user.id, book.id);
    declineRequest(owner.user.id, req.id);

    assert.equal(getBookById(book.id)!.status, "lendable");
    assert.equal(getUserById(borrower.user.id)!.credits, SIGNUP_GRANT, "declined request should be fully refunded");
    assertLedgerConsistent(borrower.user.id);
  });

  test("cancel refunds the requester and frees the book", () => {
    const owner = makeUser("Owner3");
    const borrower = makeUser("Borrower3");
    const book = makeBook(owner.library.id);
    setBookLendable(owner.user.id, book.id, true);

    const req = requestBorrow(borrower.user.id, book.id);
    cancelRequest(borrower.user.id, req.id);

    assert.equal(getBookById(book.id)!.status, "lendable");
    assert.equal(getUserById(borrower.user.id)!.credits, SIGNUP_GRANT);
    assertLedgerConsistent(borrower.user.id);
  });

  test("can't borrow your own book", () => {
    const owner = makeUser("Owner4");
    const book = makeBook(owner.library.id);
    setBookLendable(owner.user.id, book.id, true);
    assert.throws(() => requestBorrow(owner.user.id, book.id), BorrowError);
  });

  test("can't borrow without at least 1 credit", () => {
    const owner = makeUser("Owner5");
    const poorBorrower = makeUser("Poor");
    const book = makeBook(owner.library.id);
    setBookLendable(owner.user.id, book.id, true);

    // Spend the borrower down to 0 via three separate borrowable books.
    const books = [book, makeBook(owner.library.id, "B2"), makeBook(owner.library.id, "B3")];
    for (const b of books) setBookLendable(owner.user.id, b.id, true);
    for (const b of books) requestBorrow(poorBorrower.user.id, b.id);

    assert.equal(getUserById(poorBorrower.user.id)!.credits, 0);
    const oneMore = makeBook(owner.library.id, "B4");
    setBookLendable(owner.user.id, oneMore.id, true);
    assert.throws(() => requestBorrow(poorBorrower.user.id, oneMore.id), BorrowError);
  });

  test("can't request a book that's already lent out", () => {
    const owner = makeUser("Owner6");
    const first = makeUser("First");
    const second = makeUser("Second");
    const book = makeBook(owner.library.id);
    setBookLendable(owner.user.id, book.id, true);

    requestBorrow(first.user.id, book.id);
    assert.throws(() => requestBorrow(second.user.id, book.id), BorrowError);
  });

  test("owning library reference stays intact after createLibrary", () => {
    const { user, library } = makeUser("SanityCheck");
    assert.equal(getLibraryByUserId(user.id)!.id, library.id);
  });
});

after(() => {
  cleanupTestDb(dbPath);
});
