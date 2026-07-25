import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { listLedgerForUser } from "@/lib/db/queries";

export const metadata = { title: "Credits" };

const REASON_LABEL: Record<string, string> = {
  signup_bonus: "Welcome bonus",
  list_bonus: "Marked a book lendable",
  borrow_escrow: "Requested a borrow",
  borrow_declined_refund: "Request declined — refunded",
  borrow_cancelled_refund: "Request cancelled — refunded",
  lend_payout: "Book returned — payout",
};

export default async function CreditsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/?next=/credits");

  const ledger = listLedgerForUser(user.id);

  return (
    <main className="px-4 py-6">
      <h1 className="font-serif text-2xl text-shelf-700 dark:text-shelf-200">Credits</h1>
      <div className="mt-4 rounded-2xl bg-shelf-100 p-6 text-center dark:bg-ink-800">
        <p className="text-4xl font-bold text-shelf-700 dark:text-shelf-200">🪙 {user.credits}</p>
        <p className="mt-1 text-sm text-ink-400">available credits</p>
      </div>

      <div className="mt-6 rounded-xl bg-shelf-50 p-4 text-sm text-ink-500 dark:bg-ink-900 dark:text-shelf-100">
        <p className="font-medium text-ink-700 dark:text-shelf-50">How credits work</p>
        <ul className="mt-2 list-disc space-y-1 pl-4">
          <li>You started with 3 free credits.</li>
          <li>Mark a book lendable and earn +1 credit (once per book, up to 10 total).</li>
          <li>Requesting a borrow spends 1 credit.</li>
          <li>When the book is returned, that credit goes to the lender.</li>
          <li>Declined or cancelled requests are refunded automatically.</li>
        </ul>
      </div>

      <h2 className="mt-6 text-sm font-semibold uppercase tracking-wide text-ink-400">History</h2>
      {ledger.length === 0 ? (
        <p className="mt-2 text-sm text-ink-400">No activity yet.</p>
      ) : (
        <ul className="mt-2 flex flex-col divide-y divide-shelf-200 dark:divide-ink-800">
          {ledger.map((entry) => (
            <li key={entry.id} className="flex items-center justify-between py-3 text-sm">
              <div>
                <p className="text-ink-700 dark:text-shelf-50">{REASON_LABEL[entry.reason] ?? entry.reason}</p>
                <p className="text-xs text-ink-400">{new Date(entry.createdAt).toLocaleString()}</p>
              </div>
              <span className={`font-semibold ${entry.delta >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}>
                {entry.delta >= 0 ? "+" : ""}
                {entry.delta}
              </span>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
