import type { SlaState, Tone } from "@/types";
import { formatDateTime, formatDuration } from "@/utils/format";

export interface SlaTicketFields {
  status: string;
  sla_due_at: string;
  sla_hours: number;
  created_at: string;
  resolved_at: string | null;
  closed_at: string | null;
}

export interface SlaSummary {
  state: SlaState;
  remainingMs: number;
  dueAt: string;
  label: string;
  tone: Tone;
  overdueHours: number | null;
}

const DUE_SOON_MIN_MS = 4 * 60 * 60 * 1000;

export function computeSla(
  ticket: SlaTicketFields,
  now: Date = new Date(),
): SlaSummary {
  const dueMs = new Date(ticket.sla_due_at).getTime();
  const nowMs = now.getTime();
  const completedAt =
    ticket.status === "resolved"
      ? ticket.resolved_at
      : ticket.status === "closed"
        ? (ticket.resolved_at ?? ticket.closed_at)
        : null;

  if (completedAt) {
    const completedMs = new Date(completedAt).getTime();
    const met = completedMs <= dueMs;
    return {
      state: met ? "met" : "breached_resolved",
      remainingMs: dueMs - completedMs,
      dueAt: ticket.sla_due_at,
      label: met ? "Met" : "Breached",
      tone: met ? "positive" : "danger",
      overdueHours: met ? null : (completedMs - dueMs) / 3600000,
    };
  }

  const remainingMs = dueMs - nowMs;
  const windowMs = Math.max(ticket.sla_hours, 1) * 3600000;
  const dueSoonMs = Math.min(DUE_SOON_MIN_MS, windowMs * 0.25);

  if (remainingMs < 0) {
    return {
      state: "breached",
      remainingMs,
      dueAt: ticket.sla_due_at,
      label: `Overdue ${formatDuration(remainingMs)}`,
      tone: "danger",
      overdueHours: Math.abs(remainingMs) / 3600000,
    };
  }

  if (remainingMs <= dueSoonMs) {
    return {
      state: "due_soon",
      remainingMs,
      dueAt: ticket.sla_due_at,
      label: `${formatDuration(remainingMs)} left`,
      tone: "warn",
      overdueHours: null,
    };
  }

  return {
    state: "on_track",
    remainingMs,
    dueAt: ticket.sla_due_at,
    label: `${formatDuration(remainingMs)} left`,
    tone: "neutral",
    overdueHours: null,
  };
}

export function escalationLevel(
  overdueHours: number | null,
): "L1" | "L2" | "L3" | null {
  if (overdueHours === null) return null;
  if (overdueHours >= 72) return "L3";
  if (overdueHours >= 24) return "L2";
  if (overdueHours > 0) return "L1";
  return null;
}

export function resolutionHours(ticket: {
  created_at: string;
  resolved_at: string | null;
  closed_at: string | null;
}): number | null {
  const end = ticket.resolved_at ?? ticket.closed_at;
  if (!end) return null;
  const ms = new Date(end).getTime() - new Date(ticket.created_at).getTime();
  if (Number.isNaN(ms)) return null;
  return ms / 3600000;
}

export function complianceRate(
  tickets: Array<{
    resolved_at: string | null;
    closed_at: string | null;
    sla_due_at: string;
  }>,
): { rate: number | null; resolved: number; withinSla: number } {
  const completed = tickets.filter((t) => t.resolved_at ?? t.closed_at);
  if (completed.length === 0) return { rate: null, resolved: 0, withinSla: 0 };
  const withinSla = completed.filter((t) => {
    const end = new Date((t.resolved_at ?? t.closed_at) as string).getTime();
    return end <= new Date(t.sla_due_at).getTime();
  }).length;
  return {
    rate: (withinSla / completed.length) * 100,
    resolved: completed.length,
    withinSla,
  };
}

export function slaDeadlineLabel(dueAt: string): string {
  return formatDateTime(dueAt);
}

export const SLA_STATE_LABELS: Record<SlaState, string> = {
  on_track: "On track",
  due_soon: "Due soon",
  breached: "Breached",
  met: "Met",
  breached_resolved: "Breached at resolution",
};

/**
 * SLA hours are seeded per (category, priority) and snapshotted onto each
 * ticket when it is created, so policy changes never rewrite history.
 */
export const SLA_FALLBACK_HOURS = 120;
