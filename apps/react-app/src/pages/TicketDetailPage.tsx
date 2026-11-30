import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, MapPin, RotateCcw, UserRound } from "lucide-react";
import {
  Alert,
  Badge,
  Button,
  ErrorBlock,
  Field,
  LoadingBlock,
  PageHeader,
  Panel,
  Select,
  Textarea,
} from "@/components/common/ui";
import { PriorityBadge, SlaCell, StatusBadge } from "@/components/common/Badges";
import { ActivityFeed } from "@/components/tickets/ActivityFeed";
import { CommentForm } from "@/components/tickets/CommentForm";
import { useAuth } from "@/context/auth-context";
import {
  useDepartmentStaff,
  useReferenceData,
  useTicket,
  useTicketComments,
  useTicketEvents,
} from "@/hooks/queries";
import { usePageTitle } from "@/hooks/usePageTitle";
import {
  adminSetStatus,
  assignTicket,
  claimTicket,
  confirmResolution,
  reassignDepartment,
  reopenTicket,
  resolveTicket,
  setPriority as setPriorityAction,
  startWork,
} from "@/services/ticket-actions";
import { ESCALATION_LABELS, PRIORITY_LABELS, STATUS_LABELS, TICKET_PRIORITIES } from "@/utils/constants";
import { formatDateTime } from "@/utils/format";
import { computeSla, escalationLevel, SLA_STATE_LABELS } from "@/utils/sla";
import { adminStatusOptions, ticketActions } from "@/utils/ticket-status";
import { resolutionSchema } from "@/utils/validation";
import type { TicketPriority, TicketStatus } from "@/types";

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

export default function TicketDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user, profile } = useAuth();
  const ticket = useTicket(id);
  const comments = useTicketComments(id);
  const events = useTicketEvents(id);

  const isAdmin = profile?.role === "admin";
  const reference = useReferenceData(isAdmin);
  const staff = useDepartmentStaff(
    isAdmin ? ticket.data?.department_id : null,
  );

  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [resolutionNote, setResolutionNote] = useState("");
  const [priority, setPriority] = useState<TicketPriority | "">("");
  const [assignee, setAssignee] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [adminStatus, setAdminStatus] = useState<TicketStatus | "">("");
  const [adminNote, setAdminNote] = useState("");

  usePageTitle(ticket.data?.title);

  if (!profile || !user) return null;

  if (ticket.error) {
    return <ErrorBlock message={ticket.error} onRetry={ticket.refetch} />;
  }

  if (ticket.loading || !ticket.data) {
    return <LoadingBlock label="Loading ticket" />;
  }

  const data = ticket.data;
  const actions = ticketActions(data, profile.role, user.id, profile.department_id);
  const sla = computeSla(data);
  const level = escalationLevel(sla.overdueHours);
  const isCreator = data.created_by === user.id;
  const showResolution =
    data.resolution_note &&
    (data.status === "resolved" || data.status === "closed");

  async function run(
    key: string,
    action: () => Promise<void>,
    message: string,
  ) {
    setError(null);
    setNotice(null);
    setPending(key);
    try {
      await action();
      setNotice(message);
      ticket.refetch();
      comments.refetch();
      events.refetch();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "The action could not be completed.",
      );
    } finally {
      setPending(null);
    }
  }

  return (
    <>
      <div>
        <Link
          to="/tickets"
          className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-muted hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to tickets
        </Link>
      </div>

      <PageHeader
        title={data.title}
        description={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-mono text-[12px] text-muted">
              {data.ticket_number}
            </span>
            <span aria-hidden>·</span>
            <span>{data.category?.name ?? "Uncategorised"}</span>
            <span aria-hidden>·</span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" />
              {data.location?.name ?? "Unknown location"}
              {data.location_detail ? `, ${data.location_detail}` : ""}
            </span>
          </span>
        }
        meta={
          <>
            <StatusBadge status={data.status} />
            <PriorityBadge priority={data.priority} />
            <Badge tone={sla.tone === "neutral" ? "neutral" : sla.tone}>
              SLA: {SLA_STATE_LABELS[sla.state]}
            </Badge>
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

      {error && <Alert>{error}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}

      {profile.role === "admin" && data.department_id === null && (
        <Alert tone="info">
          This ticket has no department. Use the triage panel to route it before
          work starts.
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          <Panel title="Reported issue">
            <p className="whitespace-pre-wrap text-[13.5px] leading-6 text-ink-soft">
              {data.description}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-line pt-3 text-[11.5px] text-muted">
              <span>
                Reported {formatDateTime(data.created_at)} by{" "}
                <span className="font-medium text-ink-soft">
                  {data.creator?.full_name ?? "Unknown"}
                </span>
                {data.creator?.roll_number ? ` (${data.creator.roll_number})` : ""}
              </span>
              <span className="num">
                Last updated {formatDateTime(data.updated_at)}
              </span>
            </div>
          </Panel>

          {showResolution && (
            <Panel title="Resolution">
              <p className="whitespace-pre-wrap text-[13px] leading-6 text-ink-soft">
                {data.resolution_note}
              </p>
              <p className="mt-3 text-[11.5px] text-muted num">
                Resolved {formatDateTime(data.resolved_at)}
                {data.closed_at
                  ? ` · Closed ${formatDateTime(data.closed_at)}`
                  : ""}
                {data.reopen_count > 0
                  ? ` · Reopened ${data.reopen_count} time${
                      data.reopen_count === 1 ? "" : "s"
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
            {comments.error || events.error ? (
              <ErrorBlock
                message={comments.error ?? events.error ?? "Could not load activity."}
                onRetry={() => {
                  comments.refetch();
                  events.refetch();
                }}
              />
            ) : comments.loading || events.loading ? (
              <div className="p-4">
                <LoadingBlock label="Loading activity" />
              </div>
            ) : (
              <ActivityFeed
                comments={comments.data ?? []}
                events={events.data ?? []}
              />
            )}
            <CommentForm
              ticketId={data.id}
              userId={user.id}
              canInternal={actions.canCommentInternally}
              onPosted={() => {
                comments.refetch();
                events.refetch();
              }}
            />
          </Panel>
        </div>

        <aside className="space-y-4">
          <Panel title="Ticket details">
            <dl>
              <DetailRow label="Status">
                <StatusBadge status={data.status} />
              </DetailRow>
              <DetailRow label="Priority">
                <PriorityBadge priority={data.priority} />
              </DetailRow>
              <DetailRow label="Department">
                {data.department?.name ?? (
                  <span className="text-warn">Awaiting triage</span>
                )}
              </DetailRow>
              <DetailRow label="Assignee">
                {data.assignee?.full_name ?? (
                  <span className="text-muted">Unassigned</span>
                )}
              </DetailRow>
              <DetailRow label="Created">
                <span className="num">{formatDateTime(data.created_at)}</span>
              </DetailRow>
              <DetailRow label="SLA deadline">
                <span className="num">{formatDateTime(data.sla_due_at)}</span>
                <span className="mt-0.5 block text-[11.5px] text-muted">
                  {data.sla_hours}h window from creation
                </span>
              </DetailRow>
              <DetailRow label="SLA state">
                <SlaCell ticket={data} />
              </DetailRow>
              {data.assigned_at && (
                <DetailRow label="Assigned">
                  <span className="num">{formatDateTime(data.assigned_at)}</span>
                </DetailRow>
              )}
              {data.resolved_at && (
                <DetailRow label="Resolved">
                  <span className="num">{formatDateTime(data.resolved_at)}</span>
                </DetailRow>
              )}
              {data.closed_at && (
                <DetailRow label="Closed">
                  <span className="num">{formatDateTime(data.closed_at)}</span>
                </DetailRow>
              )}
              <DetailRow label="Reopened">
                <span className="num">{data.reopen_count}</span>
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
                  <div>
                    <p className="mb-2 text-[12px] leading-5 text-muted">
                      Assign this ticket to yourself and move it into your queue.
                    </p>
                    <Button
                      size="sm"
                      variant="primary"
                      disabled={pending !== null}
                      onClick={() =>
                        run(
                          "claim",
                          () =>
                            claimTicket({
                              ticketId: data.id,
                              userId: user.id,
                              departmentId: data.department_id as string,
                            }),
                          "Ticket claimed.",
                        )
                      }
                    >
                      {pending === "claim" ? "Claiming…" : "Claim ticket"}
                    </Button>
                  </div>
                )}

                {actions.canStart && !actions.canClaim && (
                  <div>
                    <p className="mb-2 text-[12px] leading-5 text-muted">
                      Mark that work has started on this issue.
                    </p>
                    <Button
                      size="sm"
                      disabled={pending !== null}
                      onClick={() =>
                        run(
                          "start",
                          () => startWork(data.id),
                          "Ticket marked in progress.",
                        )
                      }
                    >
                      {pending === "start" ? "Updating…" : "Start work"}
                    </Button>
                  </div>
                )}

                {actions.canResolve && (
                  <div className="border-t border-line pt-3">
                    <Field
                      label="Resolution note"
                      htmlFor="resolution_note"
                      required
                      hint="Explain what was fixed. The reporter will see this."
                    >
                      <Textarea
                        id="resolution_note"
                        rows={3}
                        maxLength={2000}
                        placeholder="Replaced the failed switch port and tested connectivity."
                        value={resolutionNote}
                        onChange={(event) => setResolutionNote(event.target.value)}
                        required
                      />
                    </Field>
                    <Button
                      size="sm"
                      variant="primary"
                      className="mt-2"
                      disabled={pending !== null}
                      onClick={() => {
                        const parsed = resolutionSchema.safeParse({
                          resolution_note: resolutionNote,
                        });
                        if (!parsed.success) {
                          setError(
                            parsed.error.issues[0]?.message ??
                              "Describe the resolution.",
                          );
                          return;
                        }
                        void run(
                          "resolve",
                          () => resolveTicket(data.id, parsed.data.resolution_note),
                          "Ticket resolved.",
                        );
                      }}
                    >
                      {pending === "resolve" ? "Resolving…" : "Mark resolved"}
                    </Button>
                  </div>
                )}

                {actions.canReopen && (
                  <div className="border-t border-line pt-3">
                    <p className="mb-2 text-[12px] leading-5 text-muted">
                      Return this ticket to the department if the problem is not
                      actually fixed.
                    </p>
                    <Button
                      size="sm"
                      disabled={pending !== null}
                      onClick={() =>
                        run(
                          "reopen",
                          () => reopenTicket(data.id),
                          "Ticket reopened.",
                        )
                      }
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      {pending === "reopen" ? "Reopening…" : "Reopen ticket"}
                    </Button>
                  </div>
                )}

                {actions.canConfirm && (
                  <div className="border-t border-line pt-3">
                    <p className="mb-2 text-[12px] leading-5 text-muted">
                      Close the ticket once you have confirmed the fix.
                    </p>
                    <Button
                      size="sm"
                      variant="primary"
                      disabled={pending !== null}
                      onClick={() =>
                        run(
                          "confirm",
                          () => confirmResolution({ ticketId: data.id, userId: user.id }),
                          "Ticket closed.",
                        )
                      }
                    >
                      {pending === "confirm" ? "Closing…" : "Confirm and close"}
                    </Button>
                  </div>
                )}

                {actions.canSetPriority && (
                  <div className="border-t border-line pt-3">
                    <Field
                      label="Priority"
                      htmlFor="priority"
                      hint="Changing priority recalculates the SLA deadline from the original creation time."
                    >
                      <Select
                        id="priority"
                        value={priority || data.priority}
                        onChange={(event) =>
                          setPriority(event.target.value as TicketPriority)
                        }
                      >
                        {TICKET_PRIORITIES.map((value) => (
                          <option key={value} value={value}>
                            {PRIORITY_LABELS[value]}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <Button
                      size="sm"
                      className="mt-2"
                      disabled={pending !== null}
                      onClick={() =>
                        run(
                          "priority",
                          () => setPriorityAction(data.id, priority || data.priority),
                          "Priority updated.",
                        )
                      }
                    >
                      {pending === "priority" ? "Saving…" : "Update priority"}
                    </Button>
                  </div>
                )}

                {actions.canAssign && (
                  <div className="border-t border-line pt-3">
                    <Field
                      label="Assignee"
                      htmlFor="staff_id"
                      hint={
                        (staff.data ?? []).length === 0
                          ? "No active staff in this department yet."
                          : "Only active staff in the ticket's department can be assigned."
                      }
                    >
                      <Select
                        id="staff_id"
                        value={assignee || data.assigned_to || ""}
                        onChange={(event) => setAssignee(event.target.value)}
                        disabled={(staff.data ?? []).length === 0}
                      >
                        <option value="">Unassigned</option>
                        {(staff.data ?? []).map((member) => (
                          <option key={member.id} value={member.id}>
                            {member.full_name}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <Button
                      size="sm"
                      className="mt-2"
                      disabled={pending !== null || (staff.data ?? []).length === 0}
                      onClick={() =>
                        run(
                          "assign",
                          () =>
                            assignTicket(
                              data.id,
                              assignee || data.assigned_to || null,
                            ),
                          "Assignee updated.",
                        )
                      }
                    >
                      {pending === "assign" ? "Assigning…" : "Update assignee"}
                    </Button>
                  </div>
                )}

                {profile.role === "admin" && reference.data && (
                  <div className="border-t border-line pt-3">
                    <Field
                      label="Department"
                      htmlFor="department_id"
                      hint="Moving a ticket clears any assignee outside the new team."
                    >
                      <Select
                        id="department_id"
                        value={departmentId || data.department_id || ""}
                        onChange={(event) => setDepartmentId(event.target.value)}
                        required
                      >
                        <option value="">Select department</option>
                        {reference.data.departments
                          .filter((department) => department.is_active)
                          .map((department) => (
                            <option key={department.id} value={department.id}>
                              {department.name}
                            </option>
                          ))}
                      </Select>
                    </Field>
                    <Button
                      size="sm"
                      className="mt-2"
                      disabled={pending !== null}
                      onClick={() => {
                        const target = departmentId || data.department_id;
                        if (!target) {
                          setError("Select a department first.");
                          return;
                        }
                        void run(
                          "department",
                          () => reassignDepartment(data.id, target),
                          "Department updated.",
                        );
                      }}
                    >
                      {pending === "department" ? "Moving…" : "Update department"}
                    </Button>
                  </div>
                )}

                {profile.role === "admin" && (
                  <div className="border-t border-line pt-3">
                    <Field
                      label="Administrative status change"
                      htmlFor="status"
                      hint="Use this only to correct a stuck ticket; the department should normally drive the workflow."
                    >
                      <Select
                        id="status"
                        value={adminStatus}
                        onChange={(event) =>
                          setAdminStatus(event.target.value as TicketStatus | "")
                        }
                      >
                        <option value="">Select new status</option>
                        {adminStatusOptions(data.status).map((status) => (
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
                        rows={2}
                        maxLength={2000}
                        placeholder="Reason for the administrative change…"
                        value={adminNote}
                        onChange={(event) => setAdminNote(event.target.value)}
                      />
                    </Field>
                    <Button
                      size="sm"
                      className="mt-2"
                      disabled={pending !== null}
                      onClick={() => {
                        if (!adminStatus) {
                          setError("Select a new status.");
                          return;
                        }
                        if (adminStatus === "resolved" && adminNote.trim().length < 10) {
                          setError("Describe the resolution in at least 10 characters.");
                          return;
                        }
                        void run(
                          "status",
                          () =>
                            adminSetStatus(
                              data.id,
                              adminStatus as "open" | "in_progress" | "resolved" | "closed",
                              adminNote,
                            ),
                          "Status updated.",
                        );
                      }}
                    >
                      {pending === "status" ? "Saving…" : "Apply status"}
                    </Button>
                  </div>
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
                  {data.creator?.full_name ?? "Unknown user"}
                </p>
                <p className="text-[11.5px] text-muted">
                  {data.creator?.roll_number ?? "No roll number on file"}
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
