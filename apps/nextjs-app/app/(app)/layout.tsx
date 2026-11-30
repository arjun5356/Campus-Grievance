import { requireUser } from "@/lib/auth/session";
import { getSidebarCounts } from "@/lib/queries/tickets";
import { AppShell } from "@/components/layout/app-shell";

// Every page under this layout is per-user: session cookies, RLS-scoped
// queries and role checks must run on every request, never at build time.
export const dynamic = "force-dynamic";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [{ profile }, counts] = await Promise.all([
    requireUser(),
    getSidebarCounts().catch(() => ({
      total: 0,
      open: 0,
      inProgress: 0,
      overdue: 0,
    })),
  ]);

  return (
    <AppShell
      profile={profile}
      departmentName={profile.department?.name ?? null}
      counts={counts}
    >
      {children}
    </AppShell>
  );
}
