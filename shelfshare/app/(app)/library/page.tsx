import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getLibraryByUserId, listBooksForLibrary } from "@/lib/db/queries";
import { absoluteShareUrl } from "@/lib/share";
import { LibraryView } from "@/components/LibraryView";

export const metadata = { title: "Your library" };

export default async function LibraryPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/?next=/library");

  const library = getLibraryByUserId(user.id);
  if (!library) redirect("/");

  const books = listBooksForLibrary(library.id);
  const shareUrl = await absoluteShareUrl(library.shareToken);

  return <LibraryView books={books} shareUrl={shareUrl} credits={user.credits} />;
}
