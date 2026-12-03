import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import {
  getDepartmentStaff,
  getReferenceData,
  getTicket,
  getTicketComments,
  getTicketEvents,
} from "@/lib/queries/tickets";
import { TicketDetailView } from "@/react/views/tickets/ticket-detail-view";

export async function generateMetadata({ params }) {
  const { id } = await params;
  const ticket = await getTicket(id);
  return { title: ticket ? `${ticket.ticket_number} · ${ticket.title}` : "Ticket" };
}

export default async function TicketDetailPage({ params }) {
  const { id } = await params;
  const [{ user, profile }, ticket, comments, events] = await Promise.all([
    requireUser(),
    getTicket(id),
    getTicketComments(id),
    getTicketEvents(id),
  ]);
  if (!ticket) notFound();

  const [reference, departmentStaff] =
    profile.role === "admin"
      ? await Promise.all([
          getReferenceData(),
          ticket.department_id
            ? getDepartmentStaff(ticket.department_id)
            : Promise.resolve([]),
        ])
      : [null, []];

  return (
    <TicketDetailView
      user={user}
      profile={profile}
      ticket={ticket}
      comments={comments}
      events={events}
      departments={reference?.departments ?? null}
      departmentStaff={departmentStaff}
    />
  );
}
