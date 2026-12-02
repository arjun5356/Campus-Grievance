import { Link, useSearchParams } from "react-router-dom";
import { AlertCircle, CheckCircle2, Clock, Inbox, Plus, Wrench } from "lucide-react";
import {
  ErrorBlock,
  LoadingBlock,
  PageHeader,
  Panel,
} from "@/components/common/ui";
import { Pagination } from "@/components/common/Pagination";
import { TicketFilters } from "@/components/tickets/TicketFilters";
import { readFilters } from "@/utils/ticket-filters";
import { TicketTable } from "@/components/tickets/TicketTable";
import { useAuth } from "@/context/auth-context";
import { useReferenceData, useTickets } from "@/hooks/queries";
import { usePageTitle } from "@/hooks/usePageTitle";
import { buttonClass } from "@/components/common/buttonClass";
import { cn } from "@/utils/cn";

export default function TicketsPage() {
  usePageTitle("Tickets");
  const { profile } = useAuth();
  const [params, setParams] = useSearchParams();
  const values = readFilters(params);
  const page = Math.max(1, Number(params.get("page") ?? "1") || 1);

  const reference = useReferenceData();
  const result = useTickets({
    page,
    status: values.status || undefined,
    category: values.category || undefined,
    priority: values.priority || undefined,
    department: values.department || undefined,
    search: values.q || undefined,
    sla: values.sla || undefined,
    mine: values.mine,
    userId: profile?.id,
  });

  if (!profile) return null;

  const hasFilters = Boolean(
    values.q ||
      values.status ||
      values.category ||
      values.priority ||
      values.sla ||
      values.department ||
      values.mine,
  );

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
      to: "/tickets",
      active:
        !values.status &&
        !values.sla &&
        !values.mine &&
        !values.department,
      icon: Inbox,
    },
    {
      label: "Open",
      to: "/tickets?status=open",
      active: values.status === "open",
      icon: Clock,
    },
    {
      label: "In Progress",
      to: "/tickets?status=in_progress",
      active: values.status === "in_progress",
      icon: Wrench,
    },
    {
      label: "Resolved",
      to: "/tickets?status=resolved",
      active: values.status === "resolved",
      icon: CheckCircle2,
    },
    {
      label: "Overdue",
      to: "/tickets?sla=overdue",
      active: values.sla === "overdue",
      icon: AlertCircle,
    },
  ];

  function changePage(next: number) {
    const updated = new URLSearchParams(params);
    if (next <= 1) updated.delete("page");
    else updated.set("page", String(next));
    setParams(updated);
  }

  return (
    <>
      <PageHeader
        title={copy.title}
        description={copy.description}
        actions={
          profile.role !== "admin" ? (
            <Link to="/tickets/new" className={buttonClass("primary", "md")}>
              <Plus className="h-4 w-4" />
              Create Ticket
            </Link>
          ) : undefined
        }
      />

      <nav
        aria-label="Ticket quick views"
        className="flex items-center gap-5 overflow-x-auto border-b border-line"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <Link
              key={tab.label}
              to={tab.to}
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
        {reference.data ? (
          <TicketFilters
            categories={reference.data.categories}
            departments={
              profile.role === "admin" ? reference.data.departments : undefined
            }
            showDepartment={profile.role === "admin"}
            showMine={profile.role === "staff"}
          />
        ) : null}

        {result.error ? (
          <ErrorBlock message={result.error} onRetry={result.refetch} />
        ) : result.loading || !result.data ? (
          <div className="p-4">
            <LoadingBlock label="Loading tickets" />
          </div>
        ) : (
          <>
            <TicketTable
              tickets={result.data.rows}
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
              page={result.data.page}
              totalPages={result.data.totalPages}
              total={result.data.total}
              onPageChange={changePage}
            />
          </>
        )}
      </Panel>
    </>
  );
}
