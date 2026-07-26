"use client";

import { BookCard } from "@/components/BookCover";
import type { Book } from "@/lib/db/queries";

export function BookGrid({ books, onSelect }: { books: Book[]; onSelect: (book: Book) => void }) {
  if (books.length === 0) return null;
  return (
    <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5">
      {books.map((book) => (
        <BookCard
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
  );
}
