import { requireStaffOrAdmin } from "@/lib/auth/session";
import { getOverdueTickets, listTickets } from "@/lib/queries/tickets";
import { EscalationsView } from "@/react/views/escalations/escalations-view";

export const metadata = { title: "Escalations" };

export default async function EscalationsPage() {
  const { profile } = await requireStaffOrAdmin();

  const [overdue, dueSoon] = await Promise.all([
    getOverdueTickets(200),
    listTickets({ sla: "due_soon", page: 1 }),
  ]);

  return (
    <EscalationsView
      profile={profile}
      overdue={overdue}
      dueSoonRows={dueSoon.rows}
    />
  );
}
