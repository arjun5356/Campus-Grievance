import { createClient } from "@/lib/supabase/server";
import { complianceRate, resolutionHours } from "@/lib/domain/sla";
import type { TicketPriority, TicketStatus } from "@/lib/types";

interface AnalyticsTicket {
  id: string;
  status: TicketStatus;
  priority: TicketPriority;
  category_id: string;
  department_id: string | null;
  created_at: string;
  resolved_at: string | null;
  closed_at: string | null;
  sla_due_at: string;
  category: { name: string } | null;
  department: { name: string } | null;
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

const ACTIVE: TicketStatus[] = ["open", "assigned", "in_progress"];

export async function getTicketAnalytics(days: number): Promise<TicketAnalytics> {
  const supabase = await createClient();
  const since = new Date(Date.now() - days * 86400000).toISOString();

  const { data, error } = await supabase
    .from("tickets")
    .select(
      `id, status, priority, category_id, department_id, created_at, resolved_at, closed_at, sla_due_at,
       category:categories(name),
       department:departments(name)`,
    )
    .or(`created_at.gte.${since},resolved_at.gte.${since}`)
    .limit(1000);

  if (error) throw new Error(error.message);

  const rows = (data ?? []) as unknown as AnalyticsTicket[];
  const sinceMs = Date.now() - days * 86400000;
  const created = rows.filter(
    (row) => new Date(row.created_at).getTime() >= sinceMs,
  );
  const resolved = rows.filter(
    (row) =>
      row.resolved_at !== null &&
      new Date(row.resolved_at).getTime() >= sinceMs,
  );

  const resolutionSamples = resolved
    .map((row) => resolutionHours(row))
    .filter((value): value is number => value !== null);

  const compliance = complianceRate(resolved);

  const statusBreakdown = (
    ["open", "assigned", "in_progress", "resolved", "closed"] as TicketStatus[]
  ).map((status) => ({
    status,
    count: created.filter((row) => row.status === status).length,
  }));

  const priorityBreakdown = (
    ["low", "medium", "high", "urgent"] as TicketPriority[]
  ).map((priority) => ({
    priority,
    count: created.filter((row) => row.priority === priority).length,
  }));

  const buildBreakdown = (
    keyOf: (ticket: AnalyticsTicket) => string | null,
  ): BreakdownRow[] => {
    const map = new Map<string, BreakdownRow & { resolutionSum: number; resolutionCount: number; completed: number; withinSla: number }>();

    const ensure = (key: string, label: string) => {
      const existing = map.get(key);
      if (existing) return existing;
      const row = {
        key,
        label,
        count: 0,
        avgResolutionHours: null,
        complianceRate: null,
        sample: 0,
        resolutionSum: 0,
        resolutionCount: 0,
        completed: 0,
        withinSla: 0,
      };
      map.set(key, row);
      return row;
    };

    for (const ticket of created) {
      const key = keyOf(ticket) ?? "unassigned";
      const label = key === "unassigned" ? "Awaiting triage" : key;
      ensure(label, label).count += 1;
    }

    for (const ticket of resolved) {
      const key = keyOf(ticket) ?? "unassigned";
      const label = key === "unassigned" ? "Awaiting triage" : key;
      const row = ensure(label, label);
      const hours = resolutionHours(ticket);
      if (hours !== null) {
        row.resolutionSum += hours;
        row.resolutionCount += 1;
      }
      row.completed += 1;
      const end = new Date(ticket.resolved_at ?? ticket.created_at).getTime();
      if (end <= new Date(ticket.sla_due_at).getTime()) row.withinSla += 1;
    }

    return [...map.values()]
      .map((row) => ({
        key: row.key,
        label: row.label,
        count: row.count,
        avgResolutionHours:
          row.resolutionCount > 0 ? row.resolutionSum / row.resolutionCount : null,
        complianceRate:
          row.completed > 0 ? (row.withinSla / row.completed) * 100 : null,
        sample: row.completed,
      }))
      .sort((a, b) => b.count - a.count);
  };

  const categoryRows = buildBreakdown((ticket) => ticket.category?.name ?? "Other");
  const departmentRows = buildBreakdown(
    (ticket) => ticket.department?.name ?? null,
  );

  const now = Date.now();
  const overviewOpen = created.filter((ticket) => ACTIVE.includes(ticket.status));

  const volumeMap = new Map<string, { created: number; resolved: number }>();
  for (let index = days - 1; index >= 0; index -= 1) {
    const key = new Date(now - index * 86400000).toISOString().slice(0, 10);
    volumeMap.set(key, { created: 0, resolved: 0 });
  }
  for (const ticket of created) {
    const key = ticket.created_at.slice(0, 10);
    const bucket = volumeMap.get(key);
    if (bucket) bucket.created += 1;
  }
  for (const ticket of resolved) {
    const key = (ticket.resolved_at as string).slice(0, 10);
    const bucket = volumeMap.get(key);
    if (bucket) bucket.resolved += 1;
  }

  return {
    totalCreated: created.length,
    totalResolved: resolved.length,
    avgResolutionHours:
      resolutionSamples.length > 0
        ? resolutionSamples.reduce((sum, value) => sum + value, 0) /
          resolutionSamples.length
        : null,
    compliance: compliance.rate,
    complianceSample: compliance.resolved,
    overdueOpen: overviewOpen.filter(
      (ticket) => new Date(ticket.sla_due_at).getTime() < now,
    ).length,
    unassignedOpen: overviewOpen.filter(
      (ticket) => ticket.department_id === null,
    ).length,
    statusBreakdown,
    priorityBreakdown,
    categoryRows,
    departmentRows,
    volume: [...volumeMap.entries()].map(([date, counts]) => ({
      date,
      ...counts,
    })),
  };
}
