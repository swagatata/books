"use client";

import { useActionState } from "react";
import Link from "next/link";
import { requestBorrowAction, type RequestActionResult } from "@/lib/actions/requests";
import type { Book } from "@/lib/db/queries";

const initialState: RequestActionResult = {};

export function BorrowRequestPanel({
  book,
  isOwner,
  viewerSignedIn,
  viewerCredits,
  shareToken,
}: {
  book: Book;
  isOwner: boolean;
  viewerSignedIn: boolean;
  viewerCredits: number;
  shareToken: string;
}) {
  const action = requestBorrowAction.bind(null, book.id);
  const [state, formAction, pending] = useActionState(action, initialState);

  if (isOwner) {
    return <p className="text-sm text-ink-400">This is your own book.</p>;
  }

  if (book.status !== "lendable") {
    return <p className="text-sm text-ink-400">This book is already spoken for right now.</p>;
  }

  if (!viewerSignedIn) {
    const next = `/l/${shareToken}?book=${book.id}`;
    return (
      <Link
        href={`/?next=${encodeURIComponent(next)}`}
        className="block min-h-11 rounded-lg bg-shelf-600 px-4 py-2.5 text-center text-sm font-semibold leading-[1.6rem] text-white"
      >
        Sign in to request a borrow
      </Link>
    );
  }

  if (viewerCredits < 1) {
    return (
      <div className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200">
        You need at least 1 credit to borrow. Mark one of your own books lendable to earn one —{" "}
        <Link href="/library" className="underline">
          go to your library
        </Link>
        .
      </div>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-2">
      <textarea
        name="message"
        rows={2}
        placeholder="Say hello, and mention when you'd like to pick it up (optional)"
        className="min-h-16 rounded-lg border border-shelf-200 bg-white px-3 py-2 text-sm outline-none focus:border-shelf-400 dark:border-ink-700 dark:bg-ink-900"
      />
      {state.error && <p className="text-sm text-red-600 dark:text-red-400">{state.error}</p>}
      <button
        type="submit"
        disabled={pending}
        className="min-h-11 rounded-lg bg-shelf-600 px-4 text-sm font-semibold text-white disabled:opacity-60"
      >
        {pending ? "Sending…" : "Borrow Request — uses 1 credit"}
      </button>
    </form>
  );
}
