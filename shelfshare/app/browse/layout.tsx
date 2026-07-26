import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";

export default async function BrowseLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();

  if (user) {
    return (
      <AppShell userName={user.name} credits={user.credits}>
        {children}
      </AppShell>
    );
  }

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-shelf-200 bg-shelf-50/90 px-4 py-3 backdrop-blur dark:border-ink-800 dark:bg-ink-900/90">
        <Link href="/" className="flex items-center gap-2 font-serif text-lg text-shelf-700 dark:text-shelf-200">
          <span aria-hidden>📚</span> Shelfshare
        </Link>
        <Link
          href="/"
          className="rounded-lg bg-shelf-600 px-3 py-1.5 text-sm font-semibold text-white"
        >
          Sign in
        </Link>
      </header>
      {children}
    </div>
  );
}
