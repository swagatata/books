"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { Book } from "@/lib/db/queries";

interface Row {
  id: string;
  title: string;
  author: string;
  confidence: number;
  keep: boolean;
  lendable: boolean;
}

function confidenceBadge(confidence: number) {
  if (confidence >= 0.8) {
    return { label: "Looks right", className: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200" };
  }
  if (confidence >= 0.55) {
    return { label: "Double-check", className: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200" };
  }
  return { label: "Needs review", className: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200" };
}

export function ScanReview({ scanId, books }: { scanId: string; books: Book[] }) {
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>(
    books.map((b) => ({
      id: b.id,
      title: b.title,
      author: b.author ?? "",
      confidence: b.confidence,
      keep: true,
      lendable: false,
    })),
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const keptCount = useMemo(() => rows.filter((r) => r.keep).length, [rows]);
  const allLendable = useMemo(() => rows.every((r) => !r.keep || r.lendable), [rows]);

  function update(id: string, patch: Partial<Row>) {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  }

  function toggleAllLendable() {
    const next = !allLendable;
    setRows((prev) => prev.map((r) => (r.keep ? { ...r, lendable: next } : r)));
  }

  async function commit() {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/scan/${scanId}/commit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          books: rows.map((r) => ({ id: r.id, title: r.title, author: r.author || null, keep: r.keep, lendable: r.lendable })),
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? "Couldn't save your library. Try again.");
        setSubmitting(false);
        return;
      }
      // Committing can award listing-bonus credits (lib/credits.ts), but this
      // route through /api/scan/[id]/commit is a plain fetch, not a Server
      // Action — Next only auto-revalidates the shared (app) layout (where
      // the header credit pill lives) after Server Actions. A bare push()
      // to a sibling route under that same layout leaves it stale, so
      // force a refresh alongside the navigation.
      router.push("/library");
      router.refresh();
    } catch {
      setError("Couldn't save your library. Check your connection and try again.");
      setSubmitting(false);
    }
  }

  return (
    <div className="mt-4">
      <div className="mb-3 flex items-center justify-between">
        <label className="flex items-center gap-2 text-sm text-ink-500 dark:text-shelf-100">
          <input type="checkbox" checked={allLendable} onChange={toggleAllLendable} className="h-4 w-4" />
          Mark all lendable
        </label>
        <span className="text-sm text-ink-400">{keptCount} of {rows.length} kept</span>
      </div>

      <ul className="flex flex-col gap-2">
        {rows.map((row) => {
          const badge = confidenceBadge(row.confidence);
          return (
            <li
              key={row.id}
              className={`rounded-xl border border-shelf-200 p-3 dark:border-ink-700 ${row.keep ? "" : "opacity-40"}`}
            >
              <div className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={row.keep}
                  onChange={(e) => update(row.id, { keep: e.target.checked })}
                  className="mt-1.5 h-4 w-4 shrink-0"
                  aria-label={`Keep ${row.title}`}
                />
                <div className="min-w-0 flex-1">
                  <input
                    value={row.title}
                    onChange={(e) => update(row.id, { title: e.target.value })}
                    disabled={!row.keep}
                    className="w-full min-w-0 rounded-md border-0 bg-transparent px-0 py-0.5 text-sm font-medium text-ink-900 outline-none focus:ring-1 focus:ring-shelf-300 dark:text-shelf-50"
                  />
                  <input
                    value={row.author}
                    onChange={(e) => update(row.id, { author: e.target.value })}
                    disabled={!row.keep}
                    placeholder="Author"
                    className="w-full min-w-0 rounded-md border-0 bg-transparent px-0 py-0.5 text-xs text-ink-400 outline-none focus:ring-1 focus:ring-shelf-300"
                  />
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${badge.className}`}>
                      {badge.label}
                    </span>
                    <label className="flex items-center gap-1.5 text-xs text-ink-500 dark:text-shelf-100">
                      <input
                        type="checkbox"
                        checked={row.lendable}
                        disabled={!row.keep}
                        onChange={(e) => update(row.id, { lendable: e.target.checked })}
                        className="h-3.5 w-3.5"
                      />
                      Lendable
                    </label>
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      {error && <p className="mt-3 text-sm text-red-600 dark:text-red-400">{error}</p>}

      <button
        type="button"
        disabled={submitting}
        onClick={commit}
        className="mt-5 min-h-12 w-full rounded-xl bg-shelf-600 text-base font-semibold text-white disabled:opacity-60"
      >
        {submitting ? "Saving…" : `Add ${keptCount} ${keptCount === 1 ? "book" : "books"} to library`}
      </button>
    </div>
  );
}
