"use client";

import { useEffect } from "react";
import { BookCard } from "@/components/BookCover";

const STATUS_TEXT: Record<string, string> = {
  private: "Not shared",
  lendable: "Available to borrow",
  lent_out: "Currently lent out",
};

/**
 * Modal shell for a single book. Slides up from the bottom on phones
 * (thumb-reachable close/actions), centers as a dialog on wider screens.
 * The footer (owner edit controls, or a Borrow Request button on the
 * share page) is passed in by the caller so this stays reusable.
 */
export function BookDetailModal({
  title,
  author,
  hue,
  coverUrl,
  status,
  onClose,
  footer,
  children,
}: {
  title: string;
  author?: string | null;
  hue: number;
  coverUrl?: string | null;
  status?: "private" | "lendable" | "lent_out";
  onClose: () => void;
  footer?: React.ReactNode;
  children?: React.ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/50 sm:items-center" onClick={onClose}>
      <div
        className="flex max-h-[85dvh] w-full max-w-md flex-col gap-4 overflow-y-auto rounded-t-2xl bg-shelf-50 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-xl sm:rounded-2xl dark:bg-ink-800"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-4">
          <div className="w-20 shrink-0">
            <BookCard title={title} hue={hue} coverUrl={coverUrl} status={status} />
          </div>
          <div className="min-w-0 flex-1 pt-1">
            <h2 className="font-serif text-lg leading-snug text-shelf-800 dark:text-shelf-100">{title}</h2>
            {author && <p className="mt-0.5 text-sm text-ink-400">{author}</p>}
            {status && (
              <p
                className={`mt-2 inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${
                  status === "lendable"
                    ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200"
                    : status === "lent_out"
                      ? "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200"
                      : "bg-shelf-100 text-ink-500 dark:bg-ink-700 dark:text-shelf-100"
                }`}
              >
                {STATUS_TEXT[status]}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xl text-ink-400 hover:bg-shelf-100 dark:hover:bg-ink-700"
          >
            ×
          </button>
        </div>

        {children}
        {footer}
      </div>
    </div>
  );
}
