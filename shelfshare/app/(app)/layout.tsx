import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";

/**
 * Shared shell for every signed-in route (/library, /scan, /requests,
 * /credits): enforces auth and renders the nav. The public share page
 * (/l/[token]) and landing page live outside this route group.
 */
export default async function AuthenticatedLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/?next=/library");

  return (
    <AppShell userName={user.name} credits={user.credits}>
      {children}
    </AppShell>
  );
}
