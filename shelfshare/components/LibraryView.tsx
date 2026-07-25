"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ShelfView } from "@/components/ShelfView";
import { BookGrid } from "@/components/BookGrid";
import { BookDetailModal } from "@/components/BookDetailModal";
import { ShareLinkCard } from "@/components/ShareLinkCard";
import { deleteBookAction, setBookLendableAction, updateBookAction } from "@/lib/actions/books";
import type { Book } from "@/lib/db/queries";

type Filter = "all" | "lendable" | "private" | "lent_out";

export function LibraryView({
  books,
  shareUrl,
  credits,
}: {
  books: Book[];
  shareUrl: string;
  credits: number;
}) {
  const router = useRouter();
  const [view, setView] = useState<"shelf" | "grid">("shelf");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return books.filter((b) => {
      if (filter !== "all" && b.status !== filter) return false;
      if (!q) return true;
      return b.title.toLowerCase().includes(q) || (b.author ?? "").toLowerCase().includes(q);
    });
  }, [books, query, filter]);

  const selected = books.find((b) => b.id === selectedId) ?? null;
  const stats = {
    total: books.length,
    lendable: books.filter((b) => b.status === "lendable" || b.status === "lent_out").length,
  };

  return (
    <main className="px-4 py-5 sm:px-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl text-shelf-700 dark:text-shelf-200">Your library</h1>
          <p className="mt-0.5 text-sm text-ink-400">
            {stats.total} {stats.total === 1 ? "book" : "books"} · {stats.lendable} lendable · 🪙 {credits} credits
          </p>
        </div>
        <div className="flex overflow-hidden rounded-lg ring-1 ring-shelf-200 dark:ring-ink-700">
          <button
            type="button"
            onClick={() => setView("shelf")}
            className={`min-h-9 px-3 text-sm font-medium ${view === "shelf" ? "bg-shelf-600 text-white" : "bg-transparent text-ink-500"}`}
          >
            Shelf
          </button>
          <button
            type="button"
            onClick={() => setView("grid")}
            className={`min-h-9 px-3 text-sm font-medium ${view === "grid" ? "bg-shelf-600 text-white" : "bg-transparent text-ink-500"}`}
          >
            Grid
          </button>
        </div>
      </div>

      <ShareLinkCard shareUrl={shareUrl} />

      {books.length === 0 ? (
        <EmptyState />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap gap-2">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search title or author…"
              className="min-h-10 flex-1 rounded-lg border border-shelf-200 bg-white px-3 text-sm outline-none focus:border-shelf-400 dark:border-ink-700 dark:bg-ink-800"
            />
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value as Filter)}
              className="min-h-10 rounded-lg border border-shelf-200 bg-white px-2 text-sm dark:border-ink-700 dark:bg-ink-800"
            >
              <option value="all">All</option>
              <option value="lendable">Lendable</option>
              <option value="private">Private</option>
              <option value="lent_out">Lent out</option>
            </select>
          </div>

          {filtered.length === 0 ? (
            <p className="py-12 text-center text-sm text-ink-400">No books match your search.</p>
          ) : view === "shelf" ? (
            <ShelfView books={filtered} onSelect={(b) => setSelectedId(b.id)} />
          ) : (
            <BookGrid books={filtered} onSelect={(b) => setSelectedId(b.id)} />
          )}
        </>
      )}

      {selected && (
        <OwnerBookDetail book={selected} onClose={() => setSelectedId(null)} onChanged={() => router.refresh()} />
      )}
    </main>
  );
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-shelf-300 py-16 text-center dark:border-ink-700">
      <span className="text-4xl" aria-hidden>
        📷
      </span>
      <p className="text-ink-500 dark:text-shelf-100">No books yet.</p>
      <a href="/scan" className="rounded-lg bg-shelf-600 px-4 py-2 text-sm font-semibold text-white">
        Scan a shelf
      </a>
    </div>
  );
}

function OwnerBookDetail({
  book,
  onClose,
  onChanged,
}: {
  book: Book;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(book.title);
  const [author, setAuthor] = useState(book.author ?? "");

  function run(action: () => Promise<{ error?: string }>) {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (result.error) setError(result.error);
      else onChanged();
    });
  }

  return (
    <BookDetailModal
      title={book.title}
      author={book.author}
      hue={book.coverHue}
      coverUrl={book.coverUrl}
      status={book.status}
      onClose={onClose}
      footer={
        <div className="flex flex-col gap-2">
          {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
          {editing ? (
            <div className="flex flex-col gap-2">
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="min-h-10 rounded-lg border border-shelf-200 px-3 text-sm dark:border-ink-700 dark:bg-ink-900"
                placeholder="Title"
              />
              <input
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                className="min-h-10 rounded-lg border border-shelf-200 px-3 text-sm dark:border-ink-700 dark:bg-ink-900"
                placeholder="Author"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => run(async () => {
                    const r = await updateBookAction(book.id, { title, author: author || null });
                    if (!r.error) setEditing(false);
                    return r;
                  })}
                  className="min-h-10 flex-1 rounded-lg bg-shelf-600 text-sm font-semibold text-white disabled:opacity-60"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="min-h-10 flex-1 rounded-lg border border-shelf-200 text-sm dark:border-ink-700"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={pending || book.status === "lent_out"}
                onClick={() => run(() => setBookLendableAction(book.id, book.status !== "lendable"))}
                className="min-h-11 rounded-lg bg-shelf-600 text-sm font-semibold text-white disabled:opacity-50"
              >
                {book.status === "lendable" ? "Make private" : "Mark lendable"}
              </button>
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="min-h-11 rounded-lg border border-shelf-200 text-sm font-medium dark:border-ink-700"
              >
                Edit details
              </button>
              <button
                type="button"
                disabled={pending || book.status === "lent_out"}
                onClick={() => {
                  if (confirm(`Remove "${book.title}" from your library?`)) {
                    run(() => deleteBookAction(book.id));
                  }
                }}
                className="col-span-2 min-h-11 rounded-lg text-sm font-medium text-red-600 disabled:opacity-50 dark:text-red-400"
              >
                Remove from library
              </button>
            </div>
          )}
        </div>
      }
    />
  );
}
