"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  acceptRequestAction,
  cancelRequestAction,
  declineRequestAction,
  markReturnedAction,
} from "@/lib/actions/requests";
import type { BorrowRequestStatus } from "@/lib/db/queries";

const STATUS_TEXT: Record<BorrowRequestStatus, string> = {
  pending: "Awaiting response",
  accepted: "Borrowed — on loan",
  declined: "Declined",
  cancelled: "Cancelled",
  returned: "Returned",
};

const STATUS_CLASS: Record<BorrowRequestStatus, string> = {
  pending: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200",
  accepted: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200",
  declined: "bg-shelf-100 text-ink-500 dark:bg-ink-700 dark:text-shelf-100",
  cancelled: "bg-shelf-100 text-ink-500 dark:bg-ink-700 dark:text-shelf-100",
  returned: "bg-shelf-100 text-ink-500 dark:bg-ink-700 dark:text-shelf-100",
};

export function RequestStatusPanel({
  requestId,
  status,
  role,
}: {
  requestId: string;
  status: BorrowRequestStatus;
  role: "owner" | "requester";
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function run(action: (id: string) => Promise<{ error?: string }>) {
    setError(null);
    startTransition(async () => {
      const result = await action(requestId);
      if (result.error) setError(result.error);
      else router.refresh();
    });
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-shelf-200 px-4 py-3 dark:border-ink-800">
      <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_CLASS[status]}`}>
        {STATUS_TEXT[status]}
      </span>

      <div className="flex items-center gap-2">
        {error && <span className="text-xs text-red-600 dark:text-red-400">{error}</span>}

        {status === "pending" && role === "owner" && (
          <>
            <button
              type="button"
              disabled={pending}
              onClick={() => run(acceptRequestAction)}
              className="min-h-9 rounded-lg bg-shelf-600 px-3 text-sm font-semibold text-white disabled:opacity-60"
            >
              Accept
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => run(declineRequestAction)}
              className="min-h-9 rounded-lg border border-shelf-200 px-3 text-sm font-medium disabled:opacity-60 dark:border-ink-700"
            >
              Decline
            </button>
          </>
        )}

        {status === "pending" && role === "requester" && (
          <button
            type="button"
            disabled={pending}
            onClick={() => run(cancelRequestAction)}
            className="min-h-9 rounded-lg border border-shelf-200 px-3 text-sm font-medium disabled:opacity-60 dark:border-ink-700"
          >
            Cancel request
          </button>
        )}

        {status === "accepted" && role === "owner" && (
          <button
            type="button"
            disabled={pending}
            onClick={() => run(markReturnedAction)}
            className="min-h-9 rounded-lg bg-shelf-600 px-3 text-sm font-semibold text-white disabled:opacity-60"
          >
            Mark returned
          </button>
        )}
      </div>
    </div>
  );
}
