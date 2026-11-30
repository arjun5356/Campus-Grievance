import { Badge } from "@/components/common/ui";
import {
  PRIORITY_LABELS,
  PRIORITY_TONES,
  STATUS_LABELS,
  STATUS_TONES,
} from "@/utils/constants";
import { computeSla } from "@/utils/sla";
import { formatDateTime } from "@/utils/format";
import { cn } from "@/utils/cn";
import type { TicketPriority, TicketStatus } from "@/types";

export function StatusBadge({ status }: { status: TicketStatus }) {
  return (
    <Badge tone={STATUS_TONES[status]} dot>
      {STATUS_LABELS[status]}
    </Badge>
  );
}

export function PriorityBadge({ priority }: { priority: TicketPriority }) {
  return (
    <Badge tone={PRIORITY_TONES[priority]} dot>
      {PRIORITY_LABELS[priority]}
    </Badge>
  );
}

export function SlaCell({
  ticket,
}: {
  ticket: {
    status: string;
    sla_due_at: string;
    sla_hours: number;
    created_at: string;
    resolved_at: string | null;
    closed_at: string | null;
  };
}) {
  const sla = computeSla(ticket);

  return (
    <span
      className={cn(
        "whitespace-nowrap text-[12.5px] num",
        sla.state === "breached" && "font-medium text-danger",
        sla.state === "breached_resolved" && "text-danger",
        sla.state === "due_soon" && "font-medium text-warn",
        sla.state === "met" && "text-positive",
        sla.state === "on_track" && "text-ink-soft",
      )}
      title={`Due ${formatDateTime(sla.dueAt)}`}
    >
      {sla.label}
    </span>
  );
}
