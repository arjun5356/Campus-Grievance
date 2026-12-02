import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft, MapPin, UserRound } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import {
  getDepartmentStaff,
  getReferenceData,
  getTicket,
  getTicketComments,
  getTicketEvents,
} from "@/lib/queries/tickets";
import { ticketActions } from "@/lib/domain/ticket-status";
import { computeSla, escalationLevel, SLA_STATE_LABELS } from "@/lib/domain/sla";
import { formatDateTime } from "@/lib/format";
import { ESCALATION_LABELS } from "@/lib/constants";
import { PageHeader } from "@/components/ui/page-header";
import { DetailRow, Panel } from "@/components/ui/panel";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/empty-state";
import { PriorityBadge, SlaCell, StatusBadge } from "@/components/tickets/badges";
import { ActivityFeed } from "@/components/tickets/activity-feed";
import { CommentForm } from "@/components/tickets/comment-form";
import { TicketActionsPanel } from "@/components/tickets/ticket-actions";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const ticket = await getTicket(id);
  return { title: ticket ? `${ticket.ticket_number} · ${ticket.title}` : "Ticket" };
}

export default async function TicketDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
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

  const actions = ticketActions(
    ticket,
    profile.role,
    user.id,
    profile.department_id,
  );
  const sla = computeSla(ticket);
  const level = escalationLevel(sla.overdueHours);
  const isCreator = ticket.created_by === user.id;
  const showResolution =
    ticket.resolution_note &&
    (ticket.status === "resolved" || ticket.status === "closed");

  return (
    <>
      <div>
        <Link
          href="/tickets"
          prefetch={false}
          className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-muted hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to tickets
        </Link>
      </div>

      <PageHeader
        title={ticket.title}
        description={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-mono text-[12px] text-muted">
              {ticket.ticket_number}
            </span>
            <span aria-hidden>·</span>
            <span>{ticket.category?.name ?? "Uncategorised"}</span>
            <span aria-hidden>·</span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" />
              {ticket.location?.name ?? "Unknown location"}
              {ticket.location_detail ? `, ${ticket.location_detail}` : ""}
            </span>
          </span>
        }
        meta={
          <>
            <StatusBadge status={ticket.status} />
            <PriorityBadge priority={ticket.priority} />
            <Badge tone={sla.tone}>SLA: {SLA_STATE_LABELS[sla.state]}</Badge>
            {level && (
              <Badge
                tone={
                  level === "L3" ? "danger" : level === "L2" ? "warn" : "neutral"
                }
              >
                {ESCALATION_LABELS[level]}
              </Badge>
            )}
          </>
        }
      />

      {profile.role === "admin" && ticket.department_id === null && (
        <Alert tone="info">
          This ticket has no department. Use the triage panel to route it before
          work starts.
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          <Panel title="Reported issue">
            <p className="whitespace-pre-wrap text-[13.5px] leading-6 text-ink-soft">
              {ticket.description}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-line pt-3 text-[11.5px] text-muted">
              <span>
                Reported {formatDateTime(ticket.created_at)} by{" "}
                <span className="font-medium text-ink-soft">
                  {ticket.creator?.full_name ?? "Unknown"}
                </span>
                {ticket.creator?.roll_number
                  ? ` (${ticket.creator.roll_number})`
                  : ""}
              </span>
              <span className="num">
                Last updated {formatDateTime(ticket.updated_at)}
              </span>
            </div>
          </Panel>

          {showResolution && (
            <Panel title="Resolution">
              <p className="whitespace-pre-wrap text-[13px] leading-6 text-ink-soft">
                {ticket.resolution_note}
              </p>
              <p className="mt-3 text-[11.5px] text-muted num">
                Resolved {formatDateTime(ticket.resolved_at)}
                {ticket.closed_at
                  ? ` · Closed ${formatDateTime(ticket.closed_at)}`
                  : ""}
                {ticket.reopen_count > 0
                  ? ` · Reopened ${ticket.reopen_count} time${
                      ticket.reopen_count === 1 ? "" : "s"
                    }`
                  : ""}
              </p>
            </Panel>
          )}

          <Panel
            title="Activity and comments"
            description="Status changes, assignments and the conversation on this ticket."
            flush
          >
            <ActivityFeed comments={comments} events={events} />
            <CommentForm
              ticketId={ticket.id}
              canInternal={actions.canCommentInternally}
            />
          </Panel>
        </div>

        <aside className="space-y-4">
          <Panel title="Ticket details">
            <dl>
              <DetailRow label="Status">
                <StatusBadge status={ticket.status} />
              </DetailRow>
              <DetailRow label="Priority">
                <PriorityBadge priority={ticket.priority} />
              </DetailRow>
              <DetailRow label="Department">
                {ticket.department?.name ?? (
                  <span className="text-warn">Awaiting triage</span>
                )}
              </DetailRow>
              <DetailRow label="Assignee">
                {ticket.assignee?.full_name ?? (
                  <span className="text-muted">Unassigned</span>
                )}
              </DetailRow>
              <DetailRow label="Created">
                <span className="num">{formatDateTime(ticket.created_at)}</span>
              </DetailRow>
              <DetailRow label="SLA deadline">
                <span className="num">{formatDateTime(ticket.sla_due_at)}</span>
                <span className="mt-0.5 block text-[11.5px] text-muted">
                  {ticket.sla_hours}h window from creation
                </span>
              </DetailRow>
              <DetailRow label="SLA state">
                <SlaCell ticket={ticket} />
              </DetailRow>
              {ticket.assigned_at && (
                <DetailRow label="Assigned">
                  <span className="num">{formatDateTime(ticket.assigned_at)}</span>
                </DetailRow>
              )}
              {ticket.resolved_at && (
                <DetailRow label="Resolved">
                  <span className="num">{formatDateTime(ticket.resolved_at)}</span>
                </DetailRow>
              )}
              {ticket.closed_at && (
                <DetailRow label="Closed">
                  <span className="num">{formatDateTime(ticket.closed_at)}</span>
                </DetailRow>
              )}
              <DetailRow label="Reopened">
                <span className="num">{ticket.reopen_count}</span>
              </DetailRow>
            </dl>
          </Panel>

          <TicketActionsPanel
            ticket={ticket}
            actions={actions}
            role={profile.role}
            departments={reference?.departments ?? null}
            departmentStaff={departmentStaff}
          />

          <Panel title="Reporter">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-md border border-line bg-canvas">
                <UserRound className="h-4 w-4 text-muted" strokeWidth={1.75} />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[12.5px] font-medium text-ink">
                  {ticket.creator?.full_name ?? "Unknown user"}
                </p>
                <p className="text-[11.5px] text-muted">
                  {ticket.creator?.roll_number ?? "No roll number on file"}
                </p>
              </div>
            </div>
            {isCreator && (
              <p className="mt-2 text-[11.5px] leading-4 text-muted">
                This is your ticket.
              </p>
            )}
          </Panel>
        </aside>
      </div>
    </>
  );
}
