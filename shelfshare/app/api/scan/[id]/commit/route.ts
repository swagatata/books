import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { setBookLendable } from "@/lib/credits";
import {
  deleteBook,
  getBookById,
  getLibraryByUserId,
  getScanById,
  updateBookDetails,
  updateScanStatus,
} from "@/lib/db/queries";

export const runtime = "nodejs";

interface CommitBook {
  id: string;
  title: string;
  author: string | null;
  keep: boolean;
  lendable: boolean;
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: scanId } = await params;
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

  const scan = getScanById(scanId);
  const library = getLibraryByUserId(user.id);
  if (!scan || !library || scan.libraryId !== library.id) {
    return NextResponse.json({ error: "Scan not found." }, { status: 404 });
  }

  const body = (await request.json().catch(() => null)) as { books?: CommitBook[] } | null;
  if (!body || !Array.isArray(body.books)) {
    return NextResponse.json({ error: "Malformed request." }, { status: 400 });
  }

  for (const entry of body.books) {
    // Never trust client-supplied ids blindly: only touch books that really
    // belong to this scan (and therefore this owner's library).
    const book = getBookById(entry.id);
    if (!book || book.scanId !== scanId) continue;

    if (!entry.keep) {
      deleteBook(book.id);
      continue;
    }

    const title = entry.title.trim() || book.title;
    updateBookDetails(book.id, { title, author: entry.author?.trim() || null });
    try {
      setBookLendable(user.id, book.id, entry.lendable);
    } catch {
      // Right after a fresh scan every book starts "private", so this can't
      // hit the "already lent out" guard — swallow defensively rather than
      // fail the whole commit over one row.
    }
  }

  updateScanStatus(scanId, "committed");
  return NextResponse.json({ ok: true });
}
