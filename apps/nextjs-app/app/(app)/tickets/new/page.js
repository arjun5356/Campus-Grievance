import { requireRole } from "@/lib/auth/session";
import { getReferenceData } from "@/lib/queries/tickets";
import { NewTicketView } from "@/react/views/tickets/new-ticket-view";

export const metadata = { title: "New ticket" };

export default async function NewTicketPage() {
  const [, reference] = await Promise.all([
    requireRole(["student", "staff"]),
    getReferenceData(),
  ]);

  return (
    <NewTicketView
      categories={reference.categories}
      locations={reference.locations}
    />
  );
}
