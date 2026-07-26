import { getCurrentUser } from "@/lib/auth";
import { listAllLendableBooks } from "@/lib/db/queries";
import { BrowseView } from "@/components/BrowseView";

export const metadata = { title: "Browse Books — Shelfshare" };

export default async function BrowsePage() {
  const user = await getCurrentUser();
  const books = listAllLendableBooks(user?.id);

  return (
    <BrowseView
      books={books}
      viewerSignedIn={!!user}
      viewerCredits={user?.credits ?? 0}
    />
  );
}
