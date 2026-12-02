import Link from "next/link";
import type { Metadata } from "next";
import { AlertCircle, CheckCircle2, Clock, Inbox, Plus, Wrench } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { getReferenceData, listTickets } from "@/lib/queries/tickets";
import { PageHeader } from "@/components/ui/page-header";
import { Panel } from "@/components/ui/panel";
import { Pagination } from "@/components/ui/pagination";
import { TicketTable } from "@/components/tickets/ticket-table";
import { TicketFilters } from "@/components/tickets/ticket-filters";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Tickets" };

export default async function TicketsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const value = (key: string) =>
    typeof params[key] === "string" ? (params[key] as string) : undefined;

  const isMine = value("mine") === "1";
  const page = Number(value("page") ?? "1") || 1;
  const baseFilters = {
    page,
    status: value("status"),
    category: value("category"),
    priority: value("priority"),
    department: value("department"),
    search: value("q"),
    sla: value("sla"),
    mine: isMine,
  };

  const [{ profile }, reference, prefetchedResult] = await Promise.all([
    requireUser(),
    getReferenceData(),
    isMine ? Promise.resolve(null) : listTickets(baseFilters),
  ]);

  const filters = { ...baseFilters, userId: profile.id };
  const result = prefetchedResult ?? (await listTickets(filters));

  const copy =
    profile.role === "student"
      ? {
          title: "My Support Requests",
          description:
            "Complaints you have reported, with current status and resolution deadlines.",
        }
      : profile.role === "staff"
        ? {
            title: "Support Request",
            description:
              "Tickets assigned to your department. Claim unassigned work and track SLA deadlines.",
          }
        : {
            title: "Support Request",
            description:
              "Every ticket in the system. Filter by department, status or SLA state.",
          };

  const tabs = [
    {
      label: "All Tickets",
      href: "/tickets",
      active: !filters.status && !filters.sla && !filters.mine && !filters.department,
      icon: Inbox,
    },
    {
      label: "Open",
      href: "/tickets?status=open",
      active: filters.status === "open",
      icon: Clock,
    },
    {
      label: "In Progress",
      href: "/tickets?status=in_progress",
      active: filters.status === "in_progress",
      icon: Wrench,
    },
    {
      label: "Resolved",
      href: "/tickets?status=resolved",
      active: filters.status === "resolved",
      icon: CheckCircle2,
    },
    {
      label: "Overdue",
      href: "/tickets?sla=overdue",
      active: filters.sla === "overdue",
      icon: AlertCircle,
    },
  ];

  const hasFilters = Boolean(
    filters.search ||
      filters.status ||
      filters.category ||
      filters.priority ||
      filters.sla ||
      filters.department ||
      filters.mine,
  );

  return (
    <>
      <PageHeader
        title={copy.title}
        description={copy.description}
        actions={
          profile.role !== "admin" ? (
            <Link
              href="/tickets/new"
              prefetch={false}
              className={buttonClass("primary", "md")}
            >
              <Plus className="h-4 w-4" />
              New ticket
            </Link>
          ) : undefined
        }
      />

      {/* Ecomiq underline tab bar */}
      <nav
        aria-label="Ticket quick views"
        className="flex items-center gap-5 overflow-x-auto border-b border-line"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <Link
              key={tab.label}
              href={tab.href}
              prefetch={false}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 border-b-2 pb-2.5 text-[13px] transition-colors",
                tab.active
                  ? "border-accent font-semibold text-ink"
                  : "border-transparent font-medium text-muted hover:text-ink",
              )}
            >
              <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
              {tab.label}
            </Link>
          );
        })}
      </nav>

      <Panel flush>
        <TicketFilters
          categories={reference.categories}
          departments={profile.role === "admin" ? reference.departments : undefined}
          current={{
            status: filters.status,
            category: filters.category,
            priority: filters.priority,
            department: filters.department,
            sla: filters.sla,
            q: filters.search,
            mine: filters.mine ? "1" : undefined,
          }}
          showDepartment={profile.role === "admin"}
          showMine={profile.role === "staff"}
          basePath="/tickets"
        />

        <TicketTable
          tickets={result.rows}
          showDepartment
          showAssignee={profile.role !== "student"}
          emptyTitle={
            hasFilters ? "No tickets match these filters" : "No tickets yet"
          }
          emptyDescription={
            hasFilters
              ? "Try clearing the filters to see the full queue."
              : profile.role === "student"
                ? "Report a campus issue and it will appear here."
                : "Tickets routed to your queue will appear here."
          }
        />

        <Pagination
          page={result.page}
          totalPages={result.totalPages}
          total={result.total}
          basePath="/tickets"
          params={{
            status: filters.status,
            category: filters.category,
            priority: filters.priority,
            department: filters.department,
            sla: filters.sla,
            q: filters.search,
            mine: filters.mine ? "1" : undefined,
          }}
        />
      </Panel>
    </>
  );
}
