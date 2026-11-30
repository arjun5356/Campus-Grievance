import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft, MapPin, RotateCcw, UserRound } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import {
  getDepartmentStaff,
  getReferenceData,
  getTicket,
  getTicketComments,
  getTicketEvents,
} from "@/lib/queries/tickets";
import { ticketActions, adminStatusOptions } from "@/lib/domain/ticket-status";
import { computeSla, escalationLevel, SLA_STATE_LABELS } from "@/lib/domain/sla";
import { formatDateTime } from "@/lib/format";
import {
  ESCALATION_LABELS,
  PRIORITY_LABELS,
  STATUS_LABELS,
  TICKET_PRIORITIES,
} from "@/lib/constants";
import { PageHeader } from "@/components/ui/page-header";
import { Panel } from "@/components/ui/panel";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/empty-state";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Field, Select, Textarea } from "@/components/ui/field";
import { PriorityBadge, SlaCell, StatusBadge } from "@/components/tickets/badges";
import { ActivityFeed } from "@/components/tickets/activity-feed";
import { CommentForm } from "@/components/tickets/comment-form";
import {
  adminSetStatus,
  assignTicket,
  claimTicket,
  confirmResolution,
  reassignDepartment,
  reopenTicket,
  resolveTicket,
  setPriority,
  startWork,
} from "@/app/(app)/tickets/actions";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const ticket = await getTicket(id);
  return { title: ticket ? `${ticket.ticket_number} · ${ticket.title}` : "Ticket" };
}

function DetailRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid grid-cols-[110px_minmax(0,1fr)] gap-3 border-b border-line py-2 last:border-0">
      <dt className="text-[12px] text-muted">{label}</dt>
      <dd className="min-w-0 text-[12.5px] text-ink-soft">{children}</dd>
    </div>
  );
}

export default async function TicketDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { user, profile } = await requireUser();
  const ticket = await getTicket(id);
  if (!ticket) notFound();

  const [comments, events] = await Promise.all([
    getTicketComments(id),
    getTicketEvents(id),
  ]);

  const [reference, departmentStaff] = await Promise.all([
    profile.role === "admin" ? getReferenceData() : Promise.resolve(null),
    profile.role === "admin" && ticket.department_id
      ? getDepartmentStaff(ticket.department_id)
      : Promise.resolve([]),
  ]);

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
    ticket.resolution_note && (ticket.status === "resolved" || ticket.status === "closed");

  return (
    <>
      <div>
        <Link
          href="/tickets"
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
            <Badge tone={sla.tone === "neutral" ? "neutral" : sla.tone}>
              SLA: {SLA_STATE_LABELS[sla.state]}
            </Badge>
            {level && (
              <Badge tone={level === "L3" ? "danger" : level === "L2" ? "warn" : "neutral"}>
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
              <span className="num">Last updated {formatDateTime(ticket.updated_at)}</span>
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

          {(actions.canClaim ||
            actions.canStart ||
            actions.canResolve ||
            actions.canConfirm ||
            actions.canReopen ||
            actions.canAssign ||
            actions.canSetPriority ||
            profile.role === "admin") && (
            <Panel title="Actions">
              <div className="space-y-4">
                {actions.canClaim && (
                  <ActionForm
                    action={claimTicket}
                    hidden={{ ticket_id: ticket.id }}
                  >
                    <p className="mb-2 text-[12px] leading-5 text-muted">
                      Assign this ticket to yourself and move it into your queue.
                    </p>
                    <SubmitButton variant="primary" size="sm" pendingLabel="Claiming…">
                      Claim ticket
                    </SubmitButton>
                  </ActionForm>
                )}

                {actions.canStart && !actions.canClaim && (
                  <ActionForm
                    action={startWork}
                    hidden={{ ticket_id: ticket.id }}
                  >
                    <p className="mb-2 text-[12px] leading-5 text-muted">
                      Mark that work has started on this issue.
                    </p>
                    <SubmitButton size="sm" pendingLabel="Updating…">
                      Start work
                    </SubmitButton>
                  </ActionForm>
                )}

                {actions.canResolve && (
                  <ActionForm
                    action={resolveTicket}
                    hidden={{ ticket_id: ticket.id }}
                    className="border-t border-line pt-3"
                  >
                    <Field
                      label="Resolution note"
                      htmlFor="resolution_note"
                      required
                      hint="Explain what was fixed. The reporter will see this."
                    >
                      <Textarea
                        id="resolution_note"
                        name="resolution_note"
                        rows={3}
                        maxLength={2000}
                        placeholder="Replaced the failed switch port and tested connectivity."
                        required
                      />
                    </Field>
                    <SubmitButton
                      variant="primary"
                      size="sm"
                      pendingLabel="Resolving…"
                      className="mt-2"
                    >
                      Mark resolved
                    </SubmitButton>
                  </ActionForm>
                )}

                {actions.canReopen && (
                  <ActionForm
                    action={reopenTicket}
                    hidden={{ ticket_id: ticket.id }}
                    className="border-t border-line pt-3"
                  >
                    <p className="mb-2 text-[12px] leading-5 text-muted">
                      Return this ticket to the department if the problem is not
                      actually fixed.
                    </p>
                    <SubmitButton size="sm" pendingLabel="Reopening…">
                      <RotateCcw className="h-3.5 w-3.5" />
                      Reopen ticket
                    </SubmitButton>
                  </ActionForm>
                )}

                {actions.canConfirm && (
                  <ActionForm
                    action={confirmResolution}
                    hidden={{ ticket_id: ticket.id }}
                    className="border-t border-line pt-3"
                  >
                    <p className="mb-2 text-[12px] leading-5 text-muted">
                      Close the ticket once you have confirmed the fix.
                    </p>
                    <SubmitButton variant="primary" size="sm" pendingLabel="Closing…">
                      Confirm and close
                    </SubmitButton>
                  </ActionForm>
                )}

                {actions.canSetPriority && (
                  <ActionForm
                    action={setPriority}
                    hidden={{ ticket_id: ticket.id }}
                    className="border-t border-line pt-3"
                  >
                    <Field
                      label="Priority"
                      htmlFor="priority"
                      hint="Changing priority recalculates the SLA deadline from the original creation time."
                    >
                      <Select
                        key={`priority-${ticket.priority}`}
                        id="priority"
                        name="priority"
                        defaultValue={ticket.priority}
                      >
                        {TICKET_PRIORITIES.map((value) => (
                          <option key={value} value={value}>
                            {PRIORITY_LABELS[value]}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <SubmitButton size="sm" pendingLabel="Saving…" className="mt-2">
                      Update priority
                    </SubmitButton>
                  </ActionForm>
                )}

                {actions.canAssign && (
                  <ActionForm
                    action={assignTicket}
                    hidden={{ ticket_id: ticket.id }}
                    className="border-t border-line pt-3"
                  >
                    <Field
                      label="Assignee"
                      htmlFor="staff_id"
                      hint={
                        departmentStaff.length === 0
                          ? "No active staff in this department yet."
                          : "Only active staff in the ticket's department can be assigned."
                      }
                    >
                      <Select
                        key={`assignee-${ticket.assigned_to ?? "none"}`}
                        id="staff_id"
                        name="staff_id"
                        defaultValue={ticket.assigned_to ?? ""}
                        disabled={departmentStaff.length === 0}
                      >
                        <option value="">Unassigned</option>
                        {departmentStaff.map((member) => (
                          <option key={member.id} value={member.id}>
                            {member.full_name}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <SubmitButton
                      size="sm"
                      pendingLabel="Assigning…"
                      className="mt-2"
                      disabled={departmentStaff.length === 0}
                    >
                      Update assignee
                    </SubmitButton>
                  </ActionForm>
                )}

                {profile.role === "admin" && reference && (
                  <ActionForm
                    action={reassignDepartment}
                    hidden={{ ticket_id: ticket.id }}
                    className="border-t border-line pt-3"
                  >
                    <Field
                      label="Department"
                      htmlFor="department_id"
                      hint="Moving a ticket clears any assignee outside the new team."
                    >
                      <Select
                        key={`department-${ticket.department_id ?? "none"}`}
                        id="department_id"
                        name="department_id"
                        defaultValue={ticket.department_id ?? ""}
                        required
                      >
                        <option value="">Select department</option>
                        {reference.departments
                          .filter((department) => department.is_active)
                          .map((department) => (
                            <option key={department.id} value={department.id}>
                              {department.name}
                            </option>
                          ))}
                      </Select>
                    </Field>
                    <SubmitButton size="sm" pendingLabel="Moving…" className="mt-2">
                      Update department
                    </SubmitButton>
                  </ActionForm>
                )}

                {profile.role === "admin" && (
                  <ActionForm
                    action={adminSetStatus}
                    hidden={{ ticket_id: ticket.id }}
                    className="border-t border-line pt-3"
                  >
                    <Field
                      label="Administrative status change"
                      htmlFor="status"
                      hint="Use this only to correct a stuck ticket; the department should normally drive the workflow."
                    >
                      <Select
                        key={`status-${ticket.status}`}
                        id="status"
                        name="status"
                        defaultValue=""
                      >
                        <option value="">Select new status</option>
                        {adminStatusOptions(ticket.status).map((status) => (
                          <option key={status} value={status}>
                            {STATUS_LABELS[status]}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <Field
                      label="Note"
                      htmlFor="note"
                      hint="Required when resolving."
                      className="mt-2"
                    >
                      <Textarea
                        id="note"
                        name="note"
                        rows={2}
                        maxLength={2000}
                        placeholder="Reason for the administrative change…"
                      />
                    </Field>
                    <SubmitButton size="sm" pendingLabel="Saving…" className="mt-2">
                      Apply status
                    </SubmitButton>
                  </ActionForm>
                )}
              </div>
            </Panel>
          )}

          <Panel title="Reporter">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-sm border border-line bg-canvas">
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
