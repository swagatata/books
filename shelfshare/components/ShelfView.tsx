"use client";

import { BookSpine } from "@/components/BookCover";
import type { Book } from "@/lib/db/queries";

// Must match BookSpine's fixed height (h-48 = 192px) for the shelf-ledge
// background to land exactly under every wrapped row — see the comment
// below for why this works without measuring rows in JS.
const ROW_H = 192;
const GAP_Y = 24; // gap-y-6
const LEDGE = 10;

/**
 * A `repeating-linear-gradient` tiles at a fixed period starting from the
 * content box's top-left. As long as every spine has the same fixed height
 * and the row gap is uniform, each wrapped flex row's bottom edge lands at
 * a multiple of (ROW_H + GAP_Y) regardless of how many spines fit per row —
 * so a single CSS background paints a wooden ledge under every row with no
 * JS row measurement, at any viewport width.
 */
const SHELF_BACKGROUND = `repeating-linear-gradient(to bottom, transparent 0px, transparent ${ROW_H - LEDGE}px, rgba(0,0,0,0.28) ${ROW_H - LEDGE}px, rgba(0,0,0,0.28) ${ROW_H}px, transparent ${ROW_H}px, transparent ${ROW_H + GAP_Y}px), linear-gradient(155deg, var(--color-shelf-400), var(--color-shelf-600))`;

export function ShelfView({ books, onSelect }: { books: Book[]; onSelect: (book: Book) => void }) {
  if (books.length === 0) return null;

  return (
    <div
      className="rounded-xl p-4 shadow-inner ring-1 ring-black/10"
      style={{ background: SHELF_BACKGROUND, backgroundOrigin: "content-box, border-box" }}
    >
      <div className="flex flex-wrap items-end gap-x-3 gap-y-6">
        {books.map((book) => (
          <BookSpine
            key={book.id}
            title={book.title}
            author={book.author}
            hue={book.coverHue}
            coverUrl={book.coverUrl}
            status={book.status}
            onClick={() => onSelect(book)}
          />
        ))}
      </div>
    </div>
  );
}
