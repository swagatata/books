import { getCurrentUser } from "@/lib/auth";
import { getLibraryByUserId, listBooksForLibrary } from "@/lib/db/queries";

export default async function LibraryPage() {
  const user = await getCurrentUser();
  const library = user ? getLibraryByUserId(user.id) : null;
  const books = library ? listBooksForLibrary(library.id) : [];

  return (
    <main className="px-4 py-6">
      <h1 className="font-serif text-2xl text-shelf-700 dark:text-shelf-200">Your library</h1>
      <p className="mt-1 text-sm text-ink-400">
        {books.length === 0 ? "No books yet — scan a shelf to get started." : `${books.length} books`}
      </p>
    </main>
  );
}
