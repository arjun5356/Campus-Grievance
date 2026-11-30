import { useQuery } from "@/hooks/useQuery";
import {
  getProfileById,
  listCategoriesForAdmin,
  listDepartmentsWithCounts,
  listProfiles,
  listSlaPolicies,
} from "@/services/admin";
import { getTicketAnalytics } from "@/services/analytics";
import {
  getNetworkAnalytics,
  getRecentMeasurements,
} from "@/services/network";
import {
  getDashboardStats,
  getDepartmentStaff,
  getOverdueTickets,
  getRecentTickets,
  getReferenceData,
  getSidebarCounts,
  getTicket,
  getTicketComments,
  getTicketEvents,
  listTickets,
} from "@/services/tickets";
import type { TicketFilters } from "@/types";

export function useReferenceData(enabled = true) {
  return useQuery("reference-data", getReferenceData, { enabled });
}

export function useTickets(filters: TicketFilters) {
  return useQuery(`tickets:${JSON.stringify(filters)}`, () =>
    listTickets(filters),
  );
}

export function useTicket(id: string | undefined) {
  return useQuery(
    `ticket:${id ?? "none"}`,
    () => (id ? getTicket(id) : Promise.resolve(null)),
    { enabled: Boolean(id) },
  );
}

export function useTicketComments(id: string | undefined) {
  return useQuery(
    `ticket-comments:${id ?? "none"}`,
    () => (id ? getTicketComments(id) : Promise.resolve([])),
    { enabled: Boolean(id) },
  );
}

export function useTicketEvents(id: string | undefined) {
  return useQuery(
    `ticket-events:${id ?? "none"}`,
    () => (id ? getTicketEvents(id) : Promise.resolve([])),
    { enabled: Boolean(id) },
  );
}

export function useDepartmentStaff(departmentId: string | null | undefined) {
  return useQuery(
    `department-staff:${departmentId ?? "none"}`,
    () =>
      departmentId ? getDepartmentStaff(departmentId) : Promise.resolve([]),
    { enabled: Boolean(departmentId) },
  );
}

export function useDashboardStats() {
  return useQuery("dashboard-stats", getDashboardStats);
}

export function useSidebarCounts() {
  return useQuery("sidebar-counts", getSidebarCounts);
}

export function useRecentTickets(limit = 6) {
  return useQuery(`recent-tickets:${limit}`, () => getRecentTickets(limit));
}

export function useOverdueTickets(limit = 5) {
  return useQuery(`overdue-tickets:${limit}`, () => getOverdueTickets(limit));
}

export function useDueSoonTickets() {
  return useQuery("due-soon-tickets", () =>
    listTickets({ sla: "due_soon", page: 1 }),
  );
}

export function useNetworkAnalytics(days: number) {
  return useQuery(`network-analytics:${days}`, () =>
    getNetworkAnalytics(days),
  );
}

export function useRecentMeasurements(limit = 10) {
  return useQuery(`recent-measurements:${limit}`, () =>
    getRecentMeasurements(limit),
  );
}

export function useTicketAnalytics(days: number) {
  return useQuery(`ticket-analytics:${days}`, () => getTicketAnalytics(days));
}

export function useAdminUsers() {
  return useQuery("admin-users", listProfiles);
}

export function useAdminUser(id: string | undefined) {
  return useQuery(
    `admin-user:${id ?? "none"}`,
    () => (id ? getProfileById(id) : Promise.resolve(null)),
    { enabled: Boolean(id) },
  );
}

export function useDepartmentsWithCounts() {
  return useQuery("departments-with-counts", listDepartmentsWithCounts);
}

export function useSlaPolicies() {
  return useQuery("sla-policies", listSlaPolicies);
}

export function useAdminCategories() {
  return useQuery("admin-categories", listCategoriesForAdmin);
}
