"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { logOutAction } from "@/lib/actions/auth";

const NAV_ITEMS = [
  { href: "/library", label: "Library", icon: "📚" },
  { href: "/browse", label: "Browse", icon: "🔍" },
  { href: "/scan", label: "Scan", icon: "📷" },
  { href: "/requests", label: "Requests", icon: "💬" },
  { href: "/credits", label: "Credits", icon: "🪙" },
] as const;

export function AppShell({
  userName,
  credits,
  children,
}: {
  userName: string;
  credits: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <div className="flex min-h-dvh flex-col">
      {/* Top bar: identity + credits, always visible. Doubles as nav on desktop. */}
      <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-shelf-200 bg-shelf-50/90 px-4 py-3 backdrop-blur dark:border-ink-800 dark:bg-ink-900/90">
        <Link href="/library" className="flex items-center gap-2 font-serif text-lg text-shelf-700 dark:text-shelf-200">
          <span aria-hidden>📚</span> Shelfshare
        </Link>

        <nav className="hidden items-center gap-1 sm:flex">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                pathname.startsWith(item.href)
                  ? "bg-shelf-200 text-shelf-800 dark:bg-ink-700 dark:text-shelf-50"
                  : "text-ink-600 hover:bg-shelf-100 dark:text-shelf-100 dark:hover:bg-ink-800"
              }`}
            >
              {item.icon} {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <span className="hidden text-sm text-ink-400 md:inline">Hi, {userName.split(" ")[0]}</span>
          <Link
            href="/credits"
            className="flex items-center gap-1 rounded-full bg-shelf-200 px-3 py-1.5 text-sm font-semibold text-shelf-800 dark:bg-ink-700 dark:text-shelf-50"
            title="Your credit balance"
          >
            🪙 {credits}
          </Link>
          <form action={logOutAction}>
            <button
              type="submit"
              className="hidden min-h-9 rounded-lg px-2.5 text-sm text-ink-400 hover:text-ink-700 sm:inline dark:hover:text-shelf-100"
            >
              Sign out
            </button>
          </form>
        </div>
      </header>

      <div className="flex-1 pb-20 sm:pb-0">{children}</div>

      {/* Bottom tab bar: primary nav on phones, thumb reach. Hidden at sm+. */}
      <nav
        className="fixed inset-x-0 bottom-0 z-10 flex border-t border-shelf-200 bg-shelf-50/95 backdrop-blur sm:hidden dark:border-ink-800 dark:bg-ink-900/95"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        {NAV_ITEMS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={`flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-medium ${
              pathname.startsWith(item.href)
                ? "text-shelf-700 dark:text-shelf-200"
                : "text-ink-400"
            }`}
          >
            <span className="text-lg" aria-hidden>
              {item.icon}
            </span>
            {item.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
