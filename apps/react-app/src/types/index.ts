export type UserRole = "student" | "staff" | "admin";

export type TicketStatus =
  | "open"
  | "assigned"
  | "in_progress"
  | "resolved"
  | "closed";

export type TicketPriority = "low" | "medium" | "high" | "urgent";

export type TicketEventType =
  | "created"
  | "assigned"
  | "unassigned"
  | "status_changed"
  | "priority_changed"
  | "department_changed"
  | "sla_recalculated"
  | "reopened";

export type ConnectionType = "wifi" | "ethernet" | "mobile";

export type NetworkIssueType =
  | "slow"
  | "intermittent"
  | "no_connection"
  | "high_latency"
  | "other";

export type Tone = "neutral" | "accent" | "positive" | "warn" | "danger";

export type SlaState =
  | "on_track"
  | "due_soon"
  | "breached"
  | "met"
  | "breached_resolved";

export interface Profile {
  id: string;
  full_name: string;
  role: UserRole;
  department_id: string | null;
  roll_number: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  department?: { name: string } | null;
}

export interface Department {
  id: string;
  code: string;
  name: string;
  description: string | null;
  is_active: boolean;
  sort_order: number;
}

export interface DepartmentWithCount extends Department {
  staff_count: number;
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  default_department_id: string | null;
  is_active: boolean;
  sort_order: number;
  department?: { name: string } | null;
}

export interface Location {
  id: string;
  name: string;
  building_code: string;
  is_active: boolean;
  sort_order: number;
}

export interface SlaPolicy {
  id: string;
  category_id: string;
  priority: TicketPriority;
  resolution_hours: number;
}

export interface Ticket {
  id: string;
  ticket_number: string;
  created_by: string;
  category_id: string;
  department_id: string | null;
  location_id: string;
  location_detail: string | null;
  title: string;
  description: string;
  priority: TicketPriority;
  status: TicketStatus;
  assigned_to: string | null;
  assigned_at: string | null;
  resolved_at: string | null;
  closed_at: string | null;
  resolution_note: string | null;
  reopen_count: number;
  sla_policy_id: string | null;
  sla_hours: number;
  sla_due_at: string;
  created_at: string;
  updated_at: string;
}

export interface TicketListRow {
  id: string;
  ticket_number: string;
  title: string;
  status: TicketStatus;
  priority: TicketPriority;
  category_id: string;
  department_id: string | null;
  location_id: string;
  created_by: string;
  assigned_to: string | null;
  sla_hours: number;
  sla_due_at: string;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
  closed_at: string | null;
  category: { name: string } | null;
  department: { name: string } | null;
  location: { name: string } | null;
  creator: { full_name: string } | null;
  assignee: { full_name: string } | null;
}

export interface TicketDetail extends Ticket {
  category: { name: string; slug: string } | null;
  department: { name: string; code: string } | null;
  location: { name: string; building_code: string } | null;
  creator: { full_name: string; roll_number: string | null } | null;
  assignee: { full_name: string } | null;
}

export interface TicketComment {
  id: string;
  ticket_id: string;
  author_id: string | null;
  body: string;
  is_internal: boolean;
  created_at: string;
  author: { full_name: string } | null;
}

export interface TicketEvent {
  id: string;
  ticket_id: string;
  actor_id: string | null;
  event_type: TicketEventType;
  from_value: string | null;
  to_value: string | null;
  created_at: string;
  actor: { full_name: string } | null;
}

export interface NetworkMeasurement {
  id: string;
  submitted_by: string | null;
  location_id: string;
  location_detail: string | null;
  connection_type: ConnectionType;
  issue_type: NetworkIssueType;
  download_mbps: number;
  upload_mbps: number;
  latency_ms: number;
  packet_loss_pct: number;
  description: string;
  quality_score: number;
  measured_at: string;
  created_at: string;
  location: { name: string } | null;
  submitter: { full_name: string } | null;
}

export interface NetworkLocationStat {
  location_id: string;
  location_name: string;
  submissions: number;
  avg_download: number | null;
  avg_upload: number | null;
  avg_latency: number | null;
  avg_packet_loss: number | null;
  avg_quality: number | null;
  last_reported: string | null;
}

export interface NetworkOverview {
  submissions: number;
  avg_download: number | null;
  avg_upload: number | null;
  avg_latency: number | null;
  avg_packet_loss: number | null;
  locations_reporting: number;
}

export interface NetworkIssueStat {
  issue_type: NetworkIssueType;
  submissions: number;
}

export interface ReferenceData {
  departments: Department[];
  categories: Category[];
  locations: Location[];
}

export interface TicketFilters {
  page?: number;
  status?: string;
  category?: string;
  priority?: string;
  department?: string;
  search?: string;
  sla?: string;
  mine?: boolean;
  userId?: string;
}

export interface TicketListResult {
  rows: TicketListRow[];
  total: number;
  page: number;
  totalPages: number;
}

export interface DashboardStats {
  open: number;
  assigned: number;
  inProgress: number;
  unassigned: number;
  overdue: number;
  resolvedLast30: number;
  avgResolutionHours: number | null;
  complianceRate: number | null;
  resolvedSample: number;
}

export interface BreakdownRow {
  key: string;
  label: string;
  count: number;
  avgResolutionHours: number | null;
  complianceRate: number | null;
  sample: number;
}

export interface TicketAnalytics {
  totalCreated: number;
  totalResolved: number;
  avgResolutionHours: number | null;
  compliance: number | null;
  complianceSample: number;
  overdueOpen: number;
  unassignedOpen: number;
  statusBreakdown: Array<{ status: TicketStatus; count: number }>;
  priorityBreakdown: Array<{ priority: TicketPriority; count: number }>;
  categoryRows: BreakdownRow[];
  departmentRows: BreakdownRow[];
  volume: Array<{ date: string; created: number; resolved: number }>;
}

export interface AdminUserRow extends Profile {
  department: { name: string } | null;
}

export type ActionState = {
  error?: string;
  success?: string;
  fieldErrors?: Record<string, string>;
} | null;
