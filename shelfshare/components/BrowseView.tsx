"use client";

import { useState } from "react";
import Link from "next/link";
import { BookCard } from "@/components/BookCover";
import { BookDetailModal } from "@/components/BookDetailModal";
import { BorrowRequestPanel } from "@/components/BorrowRequestPanel";
import type { BrowsableBook } from "@/lib/db/queries";

export function BrowseView({
  books,
  viewerSignedIn,
  viewerCredits,
}: {
  books: BrowsableBook[];
  viewerSignedIn: boolean;
  viewerCredits: number;
}) {
  const [search, setSearch] = useState("");
  const [selectedBook, setSelectedBook] = useState<BrowsableBook | null>(null);

  const filtered = books.filter((b) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      b.title.toLowerCase().includes(q) ||
      (b.author ?? "").toLowerCase().includes(q) ||
      b.ownerName.toLowerCase().includes(q)
    );
  });

  return (
    <main className="px-4 py-6">
      <h1 className="font-serif text-2xl text-shelf-700 dark:text-shelf-200">Browse</h1>
      <p className="mt-1 text-sm text-ink-400">
        Books available to borrow from the Shelfshare community
      </p>

      <div className="mt-4">
        <input
          type="search"
          placeholder="Search title, author, or owner..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="min-h-11 w-full rounded-lg border border-shelf-200 bg-white px-3.5 py-2.5 text-base text-ink-900 outline-none focus:border-shelf-400 focus:ring-2 focus:ring-shelf-300 dark:border-ink-600 dark:bg-ink-800 dark:text-shelf-50"
        />
      </div>

      {filtered.length === 0 ? (
        <p className="mt-12 text-center text-sm text-ink-400">
          {books.length === 0
            ? "No books available to borrow yet. Be the first to share your library!"
            : "No books match your search."}
        </p>
      ) : (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {filtered.map((book) => (
            <div key={book.id}>
              <BookCard
                title={book.title}
                author={book.author}
                hue={book.coverHue}
                coverUrl={book.coverUrl}
                status={book.status}
                onClick={() => setSelectedBook(book)}
              />
              <div className="mt-1 px-0.5">
                <p className="truncate text-xs text-ink-400">{book.ownerName}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {selectedBook && (
        <BookDetailModal
          title={selectedBook.title}
          author={selectedBook.author}
          hue={selectedBook.coverHue}
          coverUrl={selectedBook.coverUrl}
          status={selectedBook.status}
          onClose={() => setSelectedBook(null)}
          footer={
            <div className="flex flex-col gap-2">
              <p className="text-sm text-ink-400">Owner: {selectedBook.ownerName}</p>
              {selectedBook.status === "lendable" && (
                <BorrowRequestPanel
                  book={{
                    id: selectedBook.id,
                    status: selectedBook.status,
                  } as import("@/lib/db/queries").Book}
                  isOwner={false}
                  viewerSignedIn={viewerSignedIn}
                  viewerCredits={viewerCredits}
                  shareToken={selectedBook.libraryShareToken}
                />
              )}
              {selectedBook.status === "lent_out" && (
                <p className="text-sm text-amber-600 dark:text-amber-400">
                  This book is currently lent out.
                </p>
              )}
            </div>
          }
        />
      )}

      {!viewerSignedIn && books.length > 0 && (
        <div className="mt-8 rounded-lg border border-shelf-200 bg-shelf-50 p-4 text-center dark:border-ink-700 dark:bg-ink-800">
          <p className="text-sm text-ink-600 dark:text-shelf-100">
            Want to borrow a book or share your own library?
          </p>
          <Link
            href="/"
            className="mt-2 inline-block rounded-lg bg-shelf-600 px-4 py-2.5 text-sm font-semibold text-white"
          >
            Create a free account
          </Link>
        </div>
      )}
    </main>
  );
}
