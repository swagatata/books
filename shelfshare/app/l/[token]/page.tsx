import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getLibraryByShareToken, getUserById, listLendableBooksForLibrary } from "@/lib/db/queries";
import { PublicLibraryView } from "@/components/PublicLibraryView";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ token: string }>;
}): Promise<Metadata> {
  const { token } = await params;
  const library = getLibraryByShareToken(token);
  if (!library) return { title: "Library not found" };
  const owner = getUserById(library.userId);
  const books = listLendableBooksForLibrary(library.id);
  const title = `${owner?.name ?? "Someone"}'s library on Shelfshare`;
  const description = `${books.length} ${books.length === 1 ? "book" : "books"} available to borrow.`;
  return {
    title,
    description,
    openGraph: { title, description, type: "website" },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function SharedLibraryPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ book?: string }>;
}) {
  const { token } = await params;
  const library = getLibraryByShareToken(token);
  if (!library) notFound();

  const owner = getUserById(library.userId);
  if (!owner) notFound();

  const books = listLendableBooksForLibrary(library.id);
  const viewer = await getCurrentUser();
  const { book: openBookId } = await searchParams;

  return (
    <PublicLibraryView
      ownerName={owner.name}
      books={books}
      isOwner={viewer?.id === library.userId}
      viewerSignedIn={Boolean(viewer)}
      viewerCredits={viewer?.credits ?? 0}
      shareToken={token}
      initialOpenBookId={openBookId}
    />
  );
}
