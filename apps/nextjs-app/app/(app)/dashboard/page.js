import { requireUser } from "@/lib/auth/session";
import {
  getDashboardStats,
  getOverdueTickets,
  getRecentTickets,
} from "@/lib/queries/tickets";
import { DashboardView } from "@/react/views/dashboard/dashboard-view";

export const metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const [{ profile }, stats, recent, overdue] = await Promise.all([
    requireUser(),
    getDashboardStats(),
    getRecentTickets(6),
    getOverdueTickets(5),
  ]);

  return (
    <DashboardView
      profile={profile}
      stats={stats}
      recent={recent}
      overdue={overdue}
    />
  );
}
