"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ShelfView } from "@/components/ShelfView";
import { BookGrid } from "@/components/BookGrid";
import { BookDetailModal } from "@/components/BookDetailModal";
import { BorrowRequestPanel } from "@/components/BorrowRequestPanel";
import type { Book } from "@/lib/db/queries";

export function PublicLibraryView({
  ownerName,
  books,
  isOwner,
  viewerSignedIn,
  viewerCredits,
  shareToken,
  initialOpenBookId,
}: {
  ownerName: string;
  books: Book[];
  isOwner: boolean;
  viewerSignedIn: boolean;
  viewerCredits: number;
  shareToken: string;
  initialOpenBookId?: string;
}) {
  const [view, setView] = useState<"shelf" | "grid">("shelf");
  const [selectedId, setSelectedId] = useState<string | null>(initialOpenBookId ?? null);
  // Derived, not stored: if ?book=<id> pointed at something no longer lendable
  // (deleted, already borrowed), `selected` is simply null and the modal
  // doesn't render — no extra effect needed to "clear" anything.
  const selected = useMemo(() => books.find((b) => b.id === selectedId) ?? null, [books, selectedId]);
  const firstName = ownerName.split(" ")[0];

  return (
    <div className="min-h-dvh">
      <header className="flex items-center justify-between border-b border-shelf-200 px-4 py-3 dark:border-ink-800">
        <span className="flex items-center gap-2 font-serif text-lg text-shelf-700 dark:text-shelf-200">
          <span aria-hidden>📚</span> Shelfshare
        </span>
        <Link
          href={viewerSignedIn ? "/library" : "/"}
          className="rounded-lg bg-shelf-600 px-3 py-1.5 text-sm font-semibold text-white"
        >
          {viewerSignedIn ? "My library" : "Sign in"}
        </Link>
      </header>

      <main className="px-4 py-5 sm:px-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-serif text-2xl text-shelf-700 dark:text-shelf-200">
              {firstName}&rsquo;s library
            </h1>
            <p className="mt-0.5 text-sm text-ink-400">
              {books.length} {books.length === 1 ? "book" : "books"} available to borrow
            </p>
          </div>
          <div className="flex overflow-hidden rounded-lg ring-1 ring-shelf-200 dark:ring-ink-700">
            <button
              type="button"
              onClick={() => setView("shelf")}
              className={`min-h-9 px-3 text-sm font-medium ${view === "shelf" ? "bg-shelf-600 text-white" : "text-ink-500"}`}
            >
              Shelf
            </button>
            <button
              type="button"
              onClick={() => setView("grid")}
              className={`min-h-9 px-3 text-sm font-medium ${view === "grid" ? "bg-shelf-600 text-white" : "text-ink-500"}`}
            >
              Grid
            </button>
          </div>
        </div>

        {books.length === 0 ? (
          <p className="py-16 text-center text-ink-400">
            {firstName} hasn&rsquo;t marked any books lendable yet.
          </p>
        ) : view === "shelf" ? (
          <ShelfView books={books} onSelect={(b) => setSelectedId(b.id)} />
        ) : (
          <BookGrid books={books} onSelect={(b) => setSelectedId(b.id)} />
        )}
      </main>

      {selected && (
        <BookDetailModal
          title={selected.title}
          author={selected.author}
          hue={selected.coverHue}
          coverUrl={selected.coverUrl}
          status={selected.status}
          onClose={() => setSelectedId(null)}
          footer={
            <BorrowRequestPanel
              book={selected}
              isOwner={isOwner}
              viewerSignedIn={viewerSignedIn}
              viewerCredits={viewerCredits}
              shareToken={shareToken}
            />
          }
        />
      )}
    </div>
  );
}
