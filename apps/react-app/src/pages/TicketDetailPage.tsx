import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, MapPin, UserRound } from "lucide-react";
import {
  Alert,
  Badge,
  DetailRow,
  ErrorBlock,
  LoadingBlock,
  PageHeader,
  Panel,
} from "@/components/common/ui";
import { PriorityBadge, SlaCell, StatusBadge } from "@/components/common/Badges";
import { ActivityFeed } from "@/components/tickets/ActivityFeed";
import { CommentForm } from "@/components/tickets/CommentForm";
import { TicketActionsPanel } from "@/components/tickets/TicketActions";
import { useAuth } from "@/context/auth-context";
import {
  useDepartmentStaff,
  useReferenceData,
  useTicket,
  useTicketComments,
  useTicketEvents,
} from "@/hooks/queries";
import { usePageTitle } from "@/hooks/usePageTitle";
import { ESCALATION_LABELS } from "@/utils/constants";
import { formatDateTime } from "@/utils/format";
import { computeSla, escalationLevel, SLA_STATE_LABELS } from "@/utils/sla";
import { ticketActions } from "@/utils/ticket-status";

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

  usePageTitle(ticket.data?.title);

  if (!profile || !user) return null;

  if (ticket.error) {
    return <ErrorBlock message={ticket.error} onRetry={ticket.refetch} />;
  }

  if (ticket.loading || !ticket.data) {
    return <LoadingBlock label="Loading ticket" />;
  }

  const data = ticket.data;
  const actions = ticketActions(
    data,
    profile.role,
    user.id,
    profile.department_id,
  );
  const sla = computeSla(data);
  const level = escalationLevel(sla.overdueHours);
  const isCreator = data.created_by === user.id;
  const showResolution =
    data.resolution_note &&
    (data.status === "resolved" || data.status === "closed");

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

          <TicketActionsPanel
            key={`${data.id}-${data.priority}-${data.assigned_to ?? "none"}-${data.department_id ?? "none"}-${data.status}`}
            ticket={data}
            actions={actions}
            role={profile.role}
            userId={user.id}
            departments={reference.data?.departments ?? null}
            departmentStaff={staff.data ?? []}
            onError={(message) => {
              setNotice(null);
              setError(message);
            }}
            onSuccess={(message) => {
              setError(null);
              setNotice(message);
              ticket.refetch();
              comments.refetch();
              events.refetch();
            }}
          />

          <Panel title="Reporter">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-md border border-line bg-canvas">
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
