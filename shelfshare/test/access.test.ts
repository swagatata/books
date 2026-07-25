import { after, describe, test } from "node:test";
import assert from "node:assert/strict";
import { cleanupTestDb, uniqueEmail, setupIsolatedTestDb } from "./helpers";

const dbPath = setupIsolatedTestDb();

const { getDb, withTransaction } = await import("@/lib/db");
const {
  createBook,
  createLibrary,
  createUser,
  getLibraryByShareToken,
  listLendableBooksForLibrary,
} = await import("@/lib/db/queries");

function makeLibraryWithBooks() {
  return withTransaction((db) => {
    const user = createUser(db, { email: uniqueEmail("share"), name: "Share Test", passwordHash: "x", credits: 0 });
    const library = createLibrary(db, user.id, "Share Test's library");
    const priv = createBook(db, {
      libraryId: library.id,
      scanId: null,
      title: "Private Book",
      author: null,
      confidence: 1,
      coverHue: 10,
      spineOrder: 0,
    });
    const lendable = createBook(db, {
      libraryId: library.id,
      scanId: null,
      title: "Lendable Book",
      author: null,
      confidence: 1,
      coverHue: 20,
      spineOrder: 1,
    });
    db.prepare("UPDATE books SET status = 'lendable' WHERE id = ?").run(lendable.id);
    const lentOut = createBook(db, {
      libraryId: library.id,
      scanId: null,
      title: "Lent Out Book",
      author: null,
      confidence: 1,
      coverHue: 30,
      spineOrder: 2,
    });
    db.prepare("UPDATE books SET status = 'lent_out' WHERE id = ?").run(lentOut.id);
    return { user, library, priv, lendable, lentOut };
  });
}

describe("share-token access control", () => {
  test("an unknown token resolves to no library (the public page 404s)", () => {
    assert.equal(getLibraryByShareToken("this-token-does-not-exist"), null);
  });

  test("a valid token resolves to the right library", () => {
    const { library } = makeLibraryWithBooks();
    const found = getLibraryByShareToken(library.shareToken);
    assert.ok(found);
    assert.equal(found!.id, library.id);
  });

  test("the public book list excludes private books, includes lendable and lent_out", () => {
    const { library, priv, lendable, lentOut } = makeLibraryWithBooks();
    const publicBooks = listLendableBooksForLibrary(library.id);
    const ids = publicBooks.map((b) => b.id);

    assert.ok(!ids.includes(priv.id), "private book leaked into the public list");
    assert.ok(ids.includes(lendable.id));
    assert.ok(ids.includes(lentOut.id), "lent_out books should still be visible (shown as unavailable, not hidden)");
    assert.equal(publicBooks.length, 2);
  });

  test("un-publishing a library (is_public=0) makes its share token resolve to nothing", () => {
    const { library } = makeLibraryWithBooks();
    getDb().prepare("UPDATE libraries SET is_public = 0 WHERE id = ?").run(library.id);
    assert.equal(getLibraryByShareToken(library.shareToken), null);
  });

  test("share tokens are unique per library", () => {
    const { library: a } = makeLibraryWithBooks();
    const { library: b } = makeLibraryWithBooks();
    assert.notEqual(a.shareToken, b.shareToken);
  });
});

after(() => {
  cleanupTestDb(dbPath);
});
