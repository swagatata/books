import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { listRequestsForUser } from "@/lib/db/queries";

export const metadata = { title: "Requests" };

const STATUS_CLASS: Record<string, string> = {
  pending: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200",
  accepted: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200",
  declined: "bg-shelf-100 text-ink-500 dark:bg-ink-700 dark:text-shelf-100",
  cancelled: "bg-shelf-100 text-ink-500 dark:bg-ink-700 dark:text-shelf-100",
  returned: "bg-shelf-100 text-ink-500 dark:bg-ink-700 dark:text-shelf-100",
};

export default async function RequestsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/?next=/requests");

  const requests = listRequestsForUser(user.id);

  return (
    <main className="px-4 py-6">
      <h1 className="font-serif text-2xl text-shelf-700 dark:text-shelf-200">Requests</h1>

      {requests.length === 0 ? (
        <p className="mt-8 text-center text-sm text-ink-400">
          Nothing yet — borrow requests you send or receive will show up here.
        </p>
      ) : (
        <ul className="mt-4 flex flex-col gap-2">
          {requests.map((r) => {
            const iAmOwner = r.ownerId === user.id;
            const otherParty = iAmOwner ? r.requesterName : r.ownerName;
            return (
              <li key={r.id}>
                <Link
                  href={`/requests/${r.id}`}
                  className="flex items-center justify-between gap-3 rounded-xl border border-shelf-200 px-4 py-3 hover:bg-shelf-100 dark:border-ink-700 dark:hover:bg-ink-800"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink-800 dark:text-shelf-50">{r.bookTitle}</p>
                    <p className="text-xs text-ink-400">
                      {iAmOwner ? "Lending to" : "Borrowing from"} {otherParty}
                    </p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_CLASS[r.status]}`}>
                    {r.status}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
