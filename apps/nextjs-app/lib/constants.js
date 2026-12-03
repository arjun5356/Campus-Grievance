export const STATUS_LABELS = {
  open: "Open",
  assigned: "Assigned",
  in_progress: "In progress",
  resolved: "Resolved",
  closed: "Closed",
};

export const STATUS_TONES = {
  open: "neutral",
  assigned: "accent",
  in_progress: "warn",
  resolved: "positive",
  closed: "neutral",
};

export const PRIORITY_LABELS = {
  low: "Low",
  medium: "Medium",
  high: "High",
  urgent: "Urgent",
};

export const PRIORITY_TONES = {
  low: "neutral",
  medium: "neutral",
  high: "warn",
  urgent: "danger",
};

export const ROLE_LABELS = {
  student: "Student",
  staff: "Staff",
  admin: "Administrator",
};

export const CONNECTION_LABELS = {
  wifi: "Wi-Fi",
  ethernet: "Ethernet",
  mobile: "Mobile data",
};

export const ISSUE_LABELS = {
  slow: "Slow speeds",
  intermittent: "Intermittent drops",
  no_connection: "No connection",
  high_latency: "High latency",
  other: "Other",
};

export const EVENT_LABELS = {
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
};

export const TICKET_STATUSES = [
  "open",
  "assigned",
  "in_progress",
  "resolved",
  "closed",
];

export const TICKET_PRIORITIES = [
  "low",
  "medium",
  "high",
  "urgent",
];

export const NETWORK_ISSUE_TYPES = [
  "slow",
  "intermittent",
  "no_connection",
  "high_latency",
  "other",
];

export const PAGE_SIZE = 15;
export const MIN_NETWORK_SAMPLES = 3;
export const ANALYTICS_RANGES = [7, 30, 90];

export function parseAnalyticsDays(value) {
  const parsed = Number(value);
  return (ANALYTICS_RANGES).includes(parsed)
    ? (parsed)
    : 30;
}
