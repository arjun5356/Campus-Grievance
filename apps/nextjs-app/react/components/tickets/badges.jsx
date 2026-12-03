import { Badge } from "@/react/components/ui/badge";
import {
  PRIORITY_LABELS,
  PRIORITY_TONES,
  STATUS_LABELS,
  STATUS_TONES,
} from "@/lib/constants";
import { computeSla } from "@/lib/domain/sla";
import { cn } from "@/lib/utils";
import { formatDateTime } from "@/lib/format";

export function StatusBadge({ status }) {
  return (
    <Badge tone={STATUS_TONES[status]} dot>
      {STATUS_LABELS[status]}
    </Badge>
  );
}

export function PriorityBadge({ priority }) {
  return (
    <Badge tone={PRIORITY_TONES[priority]} dot>
      {PRIORITY_LABELS[priority]}
    </Badge>
  );
}

export function SlaCell({
  ticket,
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
