import { cache } from "react";
import { createClient, supabaseConfigured } from "@/lib/supabase/server";
import { PAGE_SIZE } from "@/lib/constants";
import { complianceRate, resolutionHours } from "@/lib/domain/sla";
import type {
  Category,
  Department,
  Location,
  Profile,
  TicketComment,
  TicketDetail,
  TicketEvent,
  TicketListRow,
} from "@/lib/types";

const ACTIVE_STATUSES = ["open", "assigned", "in_progress"] as const;
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const TICKET_LIST_SELECT = `
  id, ticket_number, title, status, priority, category_id, department_id, location_id,
  created_by, assigned_to, sla_hours, sla_due_at, created_at, updated_at, resolved_at, closed_at,
  category:categories(name),
  department:departments(name),
  location:locations(name),
  creator:profiles!tickets_created_by_fkey(full_name),
  assignee:profiles!tickets_assigned_to_fkey(full_name)
`;

export interface ReferenceData {
  departments: Department[];
  categories: Category[];
  locations: Location[];
}

export const getReferenceData = cache(async (): Promise<ReferenceData> => {
  const supabase = await createClient();
  const [departments, categories, locations] = await Promise.all([
    supabase
      .from("departments")
      .select("id, code, name, description, is_active, sort_order")
      .order("sort_order"),
    supabase
      .from("categories")
      .select("id, slug, name, default_department_id, is_active, sort_order, department:departments(name)")
      .order("sort_order"),
    supabase
      .from("locations")
      .select("id, name, building_code, is_active, sort_order")
      .order("sort_order"),
  ]);

  if (departments.error || categories.error || locations.error) {
    throw new Error("Could not load reference data.");
  }

  return {
    departments: (departments.data ?? []) as Department[],
    categories: (categories.data ?? []) as unknown as Category[],
    locations: (locations.data ?? []) as Location[],
  };
});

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

export async function listTickets(
  filters: TicketFilters,
): Promise<TicketListResult> {
  const supabase = await createClient();
  const page = Math.max(
    1,
    filters.page && Number.isFinite(filters.page) ? Math.floor(filters.page) : 1,
  );
  const from = (page - 1) * PAGE_SIZE;

  let query = supabase
    .from("tickets")
    .select(TICKET_LIST_SELECT, { count: "exact" });

  if (filters.status) query = query.eq("status", filters.status);
  if (filters.category) query = query.eq("category_id", filters.category);
  if (filters.priority) query = query.eq("priority", filters.priority);
  if (filters.department === "unassigned") {
    query = query.is("department_id", null);
  } else if (filters.department) {
    query = query.eq("department_id", filters.department);
  }
  if (filters.mine && filters.userId) {
    query = query.eq("assigned_to", filters.userId);
  }
  if (filters.search) {
    const term = filters.search.replace(/[%,()]/g, " ").trim();
    if (term) {
      query = query.or(
        `ticket_number.ilike.%${term}%,title.ilike.%${term}%`,
      );
    }
  }
  if (filters.sla === "overdue") {
    query = query
      .lt("sla_due_at", new Date().toISOString())
      .in("status", [...ACTIVE_STATUSES]);
  } else if (filters.sla === "due_soon") {
    const inFourHours = new Date(Date.now() + 4 * 3600000).toISOString();
    query = query
      .gte("sla_due_at", new Date().toISOString())
      .lte("sla_due_at", inFourHours)
      .in("status", [...ACTIVE_STATUSES]);
  }

  const { data, error, count } = await query
    .order("created_at", { ascending: false })
    .range(from, from + PAGE_SIZE - 1);

  if (error) throw new Error(error.message);

  const total = count ?? 0;

  return {
    rows: (data ?? []) as unknown as TicketListRow[],
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  };
}

/**
 * Cached per request: the ticket page and generateMetadata both read the same
 * ticket, and React's cache keeps that to a single database round trip.
 */
export const getTicket = cache(async function getTicket(
  id: string,
): Promise<TicketDetail | null> {
  // Called from generateMetadata before route guards run, so it must not throw
  // while Supabase is still unconfigured or for malformed UUIDs.
  if (!supabaseConfigured() || !UUID_RE.test(id)) return null;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tickets")
    .select(
      `*,
       category:categories(name, slug),
       department:departments(name, code),
       location:locations(name, building_code),
       creator:profiles!tickets_created_by_fkey(full_name, roll_number),
       assignee:profiles!tickets_assigned_to_fkey(full_name)`,
    )
    .eq("id", id)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return (data as unknown as TicketDetail | null) ?? null;
});

export async function getTicketComments(id: string): Promise<TicketComment[]> {
  if (!UUID_RE.test(id)) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("ticket_comments")
    .select("*, author:profiles(full_name)")
    .eq("ticket_id", id)
    .order("created_at", { ascending: true });

  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as TicketComment[];
}

export async function getTicketEvents(id: string): Promise<TicketEvent[]> {
  if (!UUID_RE.test(id)) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("ticket_events")
    .select("*, actor:profiles(full_name)")
    .eq("ticket_id", id)
    .order("created_at", { ascending: true });

  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as TicketEvent[];
}

export async function getDepartmentStaff(departmentId: string) {
  if (!UUID_RE.test(departmentId)) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, department_id")
    .eq("role", "staff")
    .eq("is_active", true)
    .eq("department_id", departmentId)
    .order("full_name");

  if (error) throw new Error(error.message);
  return (data ?? []) as Array<Pick<Profile, "id" | "full_name" | "department_id">>;
}

export async function getRecentTickets(limit = 6): Promise<TicketListRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tickets")
    .select(TICKET_LIST_SELECT)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as TicketListRow[];
}

export async function getOverdueTickets(limit = 6) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tickets")
    .select(TICKET_LIST_SELECT)
    .lt("sla_due_at", new Date().toISOString())
    .in("status", [...ACTIVE_STATUSES])
    .order("sla_due_at", { ascending: true })
    .limit(limit);

  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as TicketListRow[];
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

async function countByStatus(status: string): Promise<number> {
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("tickets")
    .select("*", { count: "exact", head: true })
    .eq("status", status);
  if (error) throw new Error(error.message);
  return count ?? 0;
}

export async function getDashboardStats(): Promise<DashboardStats> {
  const supabase = await createClient();
  const now = new Date().toISOString();
  const since = new Date(Date.now() - 30 * 86400000).toISOString();

  const [activeResult, completed] = await Promise.all([
    supabase
      .from("tickets")
      .select("status, department_id, sla_due_at", { count: "exact" })
      .in("status", [...ACTIVE_STATUSES])
      .limit(1000),
    supabase
      .from("tickets")
      .select("created_at, resolved_at, closed_at, sla_due_at", { count: "exact" })
      .not("resolved_at", "is", null)
      .gte("resolved_at", since)
      .limit(500),
  ]);

  if (activeResult.error) throw new Error(activeResult.error.message);
  if (completed.error) throw new Error(completed.error.message);

  let open = 0;
  let assigned = 0;
  let inProgress = 0;
  let unassigned = 0;
  let overdue = 0;

  const activeRows = activeResult.data ?? [];
  if ((activeResult.count ?? activeRows.length) <= activeRows.length) {
    for (const row of activeRows) {
      if (row.status === "open") {
        open += 1;
        if (row.department_id === null) unassigned += 1;
      } else if (row.status === "assigned") {
        assigned += 1;
      } else if (row.status === "in_progress") {
        inProgress += 1;
      }
      if (row.sla_due_at < now) overdue += 1;
    }
  } else {
    const [o, a, p, u, ov] = await Promise.all([
      countByStatus("open"),
      countByStatus("assigned"),
      countByStatus("in_progress"),
      supabase
        .from("tickets")
        .select("*", { count: "exact", head: true })
        .is("department_id", null)
        .eq("status", "open"),
      supabase
        .from("tickets")
        .select("*", { count: "exact", head: true })
        .lt("sla_due_at", now)
        .in("status", [...ACTIVE_STATUSES]),
    ]);
    open = o;
    assigned = a;
    inProgress = p;
    unassigned = u.count ?? 0;
    overdue = ov.count ?? 0;
  }

  const completedRows = (completed.data ?? []) as Array<{
    created_at: string;
    resolved_at: string | null;
    closed_at: string | null;
    sla_due_at: string;
  }>;

  const resolutionSamples = completedRows
    .map((row) => resolutionHours(row))
    .filter((value): value is number => value !== null);

  const compliance = complianceRate(completedRows);

  return {
    open,
    assigned,
    inProgress,
    unassigned,
    overdue,
    resolvedLast30: completed.count ?? completedRows.length,
    avgResolutionHours:
      resolutionSamples.length > 0
        ? resolutionSamples.reduce((sum, value) => sum + value, 0) /
          resolutionSamples.length
        : null,
    complianceRate: compliance.rate,
    resolvedSample: compliance.resolved,
  };
}

export interface SidebarCounts {
  total: number;
  open: number;
  overdue: number;
}

export const getSidebarCounts = cache(async (): Promise<SidebarCounts> => {
  const supabase = await createClient();
  const now = new Date().toISOString();

  const [totalResult, activeResult] = await Promise.all([
    supabase.from("tickets").select("*", { count: "exact", head: true }),
    supabase
      .from("tickets")
      .select("status, sla_due_at", { count: "exact" })
      .in("status", [...ACTIVE_STATUSES])
      .limit(1000),
  ]);

  const activeRows = activeResult.data ?? [];
  let open = 0;
  let overdue = 0;

  if (!activeResult.error && (activeResult.count ?? activeRows.length) <= activeRows.length) {
    for (const row of activeRows) {
      if (row.status === "open") open += 1;
      if (row.sla_due_at < now) overdue += 1;
    }
  } else {
    const [openCount, overdueResult] = await Promise.all([
      countByStatus("open"),
      supabase
        .from("tickets")
        .select("*", { count: "exact", head: true })
        .lt("sla_due_at", now)
        .in("status", [...ACTIVE_STATUSES]),
    ]);
    open = openCount;
    overdue = overdueResult.count ?? 0;
  }

  return {
    total: totalResult.count ?? 0,
    open,
    overdue,
  };
});

