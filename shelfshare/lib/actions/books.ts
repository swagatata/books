"use server";

import { getCurrentUser } from "@/lib/auth";
import { BorrowError, setBookLendable } from "@/lib/credits";
import { deleteBook, getBookById, getLibraryById, updateBookDetails } from "@/lib/db/queries";

export interface BookActionResult {
  error?: string;
}

async function requireOwnedBook(bookId: string) {
  const user = await getCurrentUser();
  if (!user) return { error: "Sign in required." as const, user: null, book: null };
  const book = getBookById(bookId);
  if (!book) return { error: "Book not found." as const, user: null, book: null };
  const library = getLibraryById(book.libraryId);
  if (!library || library.userId !== user.id) {
    return { error: "You don't own this book." as const, user: null, book: null };
  }
  return { error: null, user, book };
}

export async function updateBookAction(
  bookId: string,
  input: { title: string; author: string | null },
): Promise<BookActionResult> {
  const { error, book } = await requireOwnedBook(bookId);
  if (error || !book) return { error: error ?? "Not found." };
  const title = input.title.trim();
  if (!title) return { error: "Title can't be empty." };
  updateBookDetails(bookId, { title, author: input.author?.trim() || null });
  return {};
}

export async function setBookLendableAction(
  bookId: string,
  makeLendable: boolean,
): Promise<BookActionResult> {
  const { error, user } = await requireOwnedBook(bookId);
  if (error || !user) return { error: error ?? "Not found." };
  try {
    setBookLendable(user.id, bookId, makeLendable);
    return {};
  } catch (err) {
    if (err instanceof BorrowError) return { error: err.message };
    console.error("setBookLendableAction failed", err);
    return { error: "Something went wrong. Try again." };
  }
}

export async function deleteBookAction(bookId: string): Promise<BookActionResult> {
  const { error, book } = await requireOwnedBook(bookId);
  if (error || !book) return { error: error ?? "Not found." };
  // A book only ever carries status "lent_out" while it has an active
  // (pending or accepted) borrow request — see lib/credits.ts's state
  // machine. Deleting it here would cascade-delete that request and its
  // messages without settling the escrowed credit, so block it outright.
  if (book.status === "lent_out") {
    return { error: "This book has an active borrow request — resolve it before removing the book." };
  }
  deleteBook(bookId);
  return {};
}
