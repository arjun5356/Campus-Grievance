import { Badge } from "@/components/ui/badge";
import { EVENT_LABELS, STATUS_LABELS } from "@/lib/constants";
import { formatDateTime } from "@/lib/format";
import type { TicketComment, TicketEvent } from "@/lib/types";
import { cn } from "@/lib/utils";

function eventText(event: TicketEvent): string {
  const from = event.from_value ?? "";
  const to = event.to_value ?? "";

  switch (event.event_type) {
    case "created":
      return "created the ticket";
    case "status_changed":
      return `changed status from ${STATUS_LABELS[from as keyof typeof STATUS_LABELS] ?? from} to ${
        STATUS_LABELS[to as keyof typeof STATUS_LABELS] ?? to
      }`;
    case "assigned":
      return `assigned the ticket to ${to}`;
    case "unassigned":
      return `removed the assignee${from ? ` (${from})` : ""}`;
    case "priority_changed":
      return `changed priority from ${from} to ${to}`;
    case "department_changed":
      return `moved the ticket from ${from ?? "unassigned"} to ${to}`;
    case "sla_recalculated":
      return "recalculated the SLA deadline after a priority change";
    case "reopened":
      return "reopened the ticket";
    default:
      return EVENT_LABELS[event.event_type];
  }
}

type FeedItem =
  | { kind: "comment"; at: string; comment: TicketComment }
  | { kind: "event"; at: string; event: TicketEvent };

export function ActivityFeed({
  comments,
  events,
}: {
  comments: TicketComment[];
  events: TicketEvent[];
}) {
  const items: FeedItem[] = [
    ...events.map((event) => ({
      kind: "event" as const,
      at: event.created_at,
      event,
    })),
    ...comments.map((comment) => ({
      kind: "comment" as const,
      at: comment.created_at,
      comment,
    })),
  ].sort((a, b) => a.at.localeCompare(b.at));

  if (items.length === 0) {
    return (
      <p className="px-4 py-8 text-center text-[12.5px] text-muted">
        No activity recorded yet.
      </p>
    );
  }

  return (
    <ol className="relative space-y-4 px-4 py-4">
      <span
        aria-hidden
        className="absolute bottom-4 left-[26px] top-4 w-px bg-line"
      />
      {items.map((item) => {
        if (item.kind === "event") {
          const { event } = item;
          return (
            <li key={`event-${event.id}`} className="relative flex gap-3">
              <span
                aria-hidden
                className="relative z-10 mt-1.5 h-1.5 w-1.5 shrink-0 translate-x-[5px] rounded-full bg-line-strong"
              />
              <div className="min-w-0 pl-3">
                <p className="text-[12px] leading-5 text-muted">
                  <span className="font-medium text-ink-soft">
                    {event.actor?.full_name ?? "System"}
                  </span>{" "}
                  {eventText(event)}
                  <span className="ml-1.5 text-faint">
                    · {formatDateTime(event.created_at)}
                  </span>
                </p>
              </div>
            </li>
          );
        }

        const { comment } = item;
        return (
          <li key={`comment-${comment.id}`} className="relative flex gap-3">
            <span
              aria-hidden
              className={cn(
                "relative z-10 mt-1.5 h-1.5 w-1.5 shrink-0 translate-x-[5px] rounded-full",
                comment.is_internal ? "bg-warn" : "bg-accent",
              )}
            />
            <div className="min-w-0 flex-1 pl-3">
              <div className="rounded-md border border-line bg-surface">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3 py-1.5">
                  <p className="text-[12px] font-medium text-ink">
                    {comment.author?.full_name ?? "Deleted user"}
                    {comment.is_internal && (
                      <Badge tone="warn" className="ml-2">
                        Internal note
                      </Badge>
                    )}
                  </p>
                  <p className="text-[11px] text-faint">
                    {formatDateTime(comment.created_at)}
                  </p>
                </div>
                <p className="whitespace-pre-wrap px-3 py-2.5 text-[13px] leading-6 text-ink-soft">
                  {comment.body}
                </p>
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
