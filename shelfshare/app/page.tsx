import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { AuthForms } from "@/components/AuthForms";

export default async function LandingPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getCurrentUser();
  if (user) redirect("/library");

  const params = await searchParams;
  const nextParam = params.next;
  const next = typeof nextParam === "string" ? nextParam : undefined;

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-8 px-6 py-12">
      <div className="flex flex-col items-center gap-2 text-center">
        <span className="text-4xl" aria-hidden>
          📚
        </span>
        <h1 className="font-serif text-4xl text-shelf-700 dark:text-shelf-200">Shelfshare</h1>
        <p className="max-w-xs text-ink-600 dark:text-shelf-100">
          Photograph your bookshelf. Get a virtual library you can share, and lend from.
        </p>
      </div>
      <AuthForms next={next} />
      <Link
        href="/browse"
        className="text-sm text-shelf-600 underline underline-offset-2 dark:text-shelf-300"
      >
        Browse books without signing up
      </Link>
    </main>
  );
}
