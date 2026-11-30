import type {
  ConnectionType,
  NetworkIssueType,
  TicketEventType,
  TicketPriority,
  TicketStatus,
  Tone,
  UserRole,
} from "@/lib/types";

export const STATUS_LABELS: Record<TicketStatus, string> = {
  open: "Open",
  assigned: "Assigned",
  in_progress: "In progress",
  resolved: "Resolved",
  closed: "Closed",
};

export const STATUS_TONES: Record<TicketStatus, Tone> = {
  open: "neutral",
  assigned: "accent",
  in_progress: "warn",
  resolved: "positive",
  closed: "neutral",
};

export const PRIORITY_LABELS: Record<TicketPriority, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  urgent: "Urgent",
};

export const PRIORITY_TONES: Record<TicketPriority, Tone> = {
  low: "neutral",
  medium: "neutral",
  high: "warn",
  urgent: "danger",
};

export const ROLE_LABELS: Record<UserRole, string> = {
  student: "Student",
  staff: "Staff",
  admin: "Administrator",
};

export const CONNECTION_LABELS: Record<ConnectionType, string> = {
  wifi: "Wi-Fi",
  ethernet: "Ethernet",
  mobile: "Mobile data",
};

export const ISSUE_LABELS: Record<NetworkIssueType, string> = {
  slow: "Slow speeds",
  intermittent: "Intermittent drops",
  no_connection: "No connection",
  high_latency: "High latency",
  other: "Other",
};

export const EVENT_LABELS: Record<TicketEventType, string> = {
  created: "Ticket created",
  assigned: "Assignee changed",
  unassigned: "Assignee removed",
  status_changed: "Status changed",
  priority_changed: "Priority changed",
  department_changed: "Department changed",
  sla_recalculated: "SLA deadline recalculated",
  reopened: "Ticket reopened",
};

export const ESCALATION_LABELS = {
  L1: "Level 1 · 0–24h overdue",
  L2: "Level 2 · 24–72h overdue",
  L3: "Level 3 · 72h+ overdue",
} as const;

export const TICKET_STATUSES: TicketStatus[] = [
  "open",
  "assigned",
  "in_progress",
  "resolved",
  "closed",
];

export const TICKET_PRIORITIES: TicketPriority[] = [
  "low",
  "medium",
  "high",
  "urgent",
];

export const NETWORK_ISSUE_TYPES: NetworkIssueType[] = [
  "slow",
  "intermittent",
  "no_connection",
  "high_latency",
  "other",
];

export const PAGE_SIZE = 15;
export const MIN_NETWORK_SAMPLES = 3;
export const ANALYTICS_RANGES = [7, 30, 90] as const;
export type AnalyticsRange = (typeof ANALYTICS_RANGES)[number];

export function parseAnalyticsDays(value: string | null | undefined): AnalyticsRange {
  const parsed = Number(value);
  return (ANALYTICS_RANGES as readonly number[]).includes(parsed)
    ? (parsed as AnalyticsRange)
    : 30;
}
