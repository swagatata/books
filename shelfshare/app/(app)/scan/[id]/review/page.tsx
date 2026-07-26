import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getBooksByScanId, getLibraryByUserId, getScanById } from "@/lib/db/queries";
import { ScanReview } from "@/components/ScanReview";

export const metadata = { title: "Review scan" };

export default async function ScanReviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) redirect("/?next=/scan");

  const scan = getScanById(id);
  const library = getLibraryByUserId(user.id);
  if (!scan || !library || scan.libraryId !== library.id) notFound();

  if (scan.status === "committed") redirect("/library");

  const books = getBooksByScanId(id);

  return (
    <main className="px-4 py-6">
      <h1 className="font-serif text-2xl text-shelf-700 dark:text-shelf-200">Review your shelf</h1>
      <p className="mt-1 text-sm text-ink-400">
        {books.length === 0
          ? "We couldn't make out any books in that photo."
          : "Check anything marked low-confidence, drop what doesn't belong, and choose what to lend."}
      </p>
      {books.length === 0 ? (
        <a href="/scan" className="mt-6 inline-block rounded-lg bg-shelf-600 px-4 py-2 text-sm font-semibold text-white">
          Try another photo
        </a>
      ) : (
        <ScanReview scanId={id} books={books} />
      )}
    </main>
  );
}
