import { requireUser } from "@/lib/auth/session";
import { getReferenceData, listTickets } from "@/lib/queries/tickets";
import { TicketsView } from "@/react/views/tickets/tickets-view";

export const metadata = { title: "Tickets" };

export default async function TicketsPage({ searchParams }) {
  const params = await searchParams;
  const value = (key) =>
    typeof params[key] === "string" ? params[key] : undefined;

  const isMine = value("mine") === "1";
  const page = Number(value("page") ?? "1") || 1;
  const baseFilters = {
    page,
    status: value("status"),
    category: value("category"),
    priority: value("priority"),
    department: value("department"),
    search: value("q"),
    sla: value("sla"),
    mine: isMine,
  };

  const [{ profile }, reference, prefetchedResult] = await Promise.all([
    requireUser(),
    getReferenceData(),
    isMine ? Promise.resolve(null) : listTickets(baseFilters),
  ]);

  const filters = { ...baseFilters, userId: profile.id };
  const result = prefetchedResult ?? (await listTickets(filters));

  return (
    <TicketsView
      profile={profile}
      reference={reference}
      filters={filters}
      result={result}
    />
  );
}
