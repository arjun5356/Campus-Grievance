import { Link } from "react-router-dom";
import { AlertTriangle, Plus } from "lucide-react";
import { PageHeader, Panel, StatStrip, LoadingBlock, ErrorBlock } from "@/components/common/ui";
import { TicketTable } from "@/components/tickets/TicketTable";
import { useAuth } from "@/context/auth-context";
import {
  useDashboardStats,
  useOverdueTickets,
  useRecentTickets,
} from "@/hooks/queries";
import { usePageTitle } from "@/hooks/usePageTitle";
import { formatHours, formatPercent } from "@/utils/format";
import { buttonClass } from "@/components/common/buttonClass";

export default function DashboardPage() {
  usePageTitle("Dashboard");
  const { profile } = useAuth();
  const stats = useDashboardStats();
  const recent = useRecentTickets(6);
  const overdue = useOverdueTickets(5);

  if (!profile) return null;

  const copy =
    profile.role === "student"
      ? {
          title: `Welcome, ${profile.full_name.split(" ")[0]}`,
          description:
            "Your reported issues, their current state and resolution deadlines.",
        }
      : profile.role === "staff"
        ? {
            title: "Department dashboard",
            description: `Queue health for ${profile.department?.name ?? "your department"} — active work, deadlines and recent activity.`,
          }
        : {
            title: "Operations dashboard",
            description:
              "Campus-wide ticket load, SLA performance and outstanding work.",
          };

  const deadlineHref =
    profile.role === "student" ? "/tickets?sla=overdue" : "/escalations";

  return (
    <>
      <PageHeader
        title={copy.title}
        description={copy.description}
        actions={
          profile.role !== "admin" ? (
            <Link to="/tickets/new" className={buttonClass("primary", "sm")}>
              <Plus className="h-3.5 w-3.5" />
              New complaint
            </Link>
          ) : (
            <Link to="/admin/users" className={buttonClass("secondary", "sm")}>
              Manage users
            </Link>
          )
        }
      />

      {stats.error ? (
        <ErrorBlock message={stats.error} onRetry={stats.refetch} />
      ) : stats.loading || !stats.data ? (
        <LoadingBlock label="Loading dashboard" />
      ) : (
        <>
          <StatStrip
            items={[
              { label: "Open", value: stats.data.open, hint: "Awaiting assignment" },
              {
                label: "Assigned",
                value: stats.data.assigned,
                hint: "Owned, not started",
              },
              {
                label: "In progress",
                value: stats.data.inProgress,
                hint: "Work underway",
              },
              {
                label: "Overdue",
                value: (
                  <span className={stats.data.overdue > 0 ? "text-danger" : undefined}>
                    {stats.data.overdue}
                  </span>
                ),
                hint: "Past the SLA deadline",
              },
              {
                label: "Resolved · 30d",
                value: stats.data.resolvedLast30,
                hint:
                  stats.data.avgResolutionHours !== null
                    ? `${formatHours(stats.data.avgResolutionHours)} average`
                    : "No resolutions yet",
              },
            ]}
          />

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-line bg-surface px-4 py-3.5">
              <p className="text-[11.5px] font-medium text-muted">
                Active workload
              </p>
              <p className="mt-1 text-[13px] leading-5 text-ink-soft">
                <span className="text-[18px] font-semibold text-ink num">
                  {stats.data.open + stats.data.assigned + stats.data.inProgress}
                </span>{" "}
                ticket
                {stats.data.open + stats.data.assigned + stats.data.inProgress === 1
                  ? ""
                  : "s"}{" "}
                open, assigned or in progress.
              </p>
            </div>
            <div className="rounded-lg border border-line bg-surface px-4 py-3.5">
              <p className="text-[11.5px] font-medium text-muted">
                SLA compliance · 30d
              </p>
              <p className="mt-1 text-[13px] leading-5 text-ink-soft">
                <span className="text-[18px] font-semibold text-ink num">
                  {formatPercent(stats.data.complianceRate, 0)}
                </span>{" "}
                {stats.data.resolvedSample > 0
                  ? `across ${stats.data.resolvedSample} completed ticket${
                      stats.data.resolvedSample === 1 ? "" : "s"
                    }.`
                  : "— no completed tickets in this period."}
              </p>
            </div>
            <div className="rounded-lg border border-line bg-surface px-4 py-3.5">
              <p className="text-[11.5px] font-medium text-muted">
                {profile.role === "admin" ? "Awaiting triage" : "Deadline watch"}
              </p>
              <p className="mt-1 text-[13px] leading-5 text-ink-soft">
                {profile.role === "admin" ? (
                  <>
                    <Link
                      to="/tickets?department=unassigned"
                      className="text-[17px] font-semibold text-ink underline-offset-2 hover:underline num"
                    >
                      {stats.data.unassigned}
                    </Link>{" "}
                    open ticket{stats.data.unassigned === 1 ? "" : "s"} without a
                    department.
                  </>
                ) : (
                  <>
                    <span className="text-[17px] font-semibold text-ink num">
                      {stats.data.overdue}
                    </span>{" "}
                    overdue,{" "}
                    <Link
                      to={deadlineHref}
                      className="text-accent underline-offset-2 hover:underline"
                    >
                      review overdue work
                    </Link>
                    .
                  </>
                )}
              </p>
            </div>
          </div>
        </>
      )}

      {(stats.data?.overdue ?? 0) > 0 || profile.role === "admin" ? (
        <Panel
          title={
            <span className="inline-flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-warn" strokeWidth={1.75} />
              {profile.role === "admin" ? "Oldest overdue tickets" : "Needs attention"}
            </span>
          }
          description="Active tickets past their resolution deadline, longest overdue first."
          action={
            <Link
              to={deadlineHref}
              className="text-[12.5px] font-medium text-accent underline-offset-2 hover:underline"
            >
              {profile.role === "student" ? "All overdue" : "All escalations"}
            </Link>
          }
          flush
        >
          {overdue.error ? (
            <ErrorBlock message={overdue.error} onRetry={overdue.refetch} />
          ) : overdue.loading ? (
            <div className="p-4">
              <LoadingBlock label="Loading overdue tickets" />
            </div>
          ) : (
            <TicketTable
              tickets={overdue.data ?? []}
              showDepartment
              showAssignee={profile.role !== "student"}
              emptyTitle="Nothing overdue"
              emptyDescription="Every active ticket is still within its SLA window."
            />
          )}
        </Panel>
      ) : null}

      <Panel
        title="Recent tickets"
        description="The latest reported issues visible to your account."
        action={
          <Link
            to="/tickets"
            className="text-[12.5px] font-medium text-accent underline-offset-2 hover:underline"
          >
            View all
          </Link>
        }
        flush
      >
        {recent.error ? (
          <ErrorBlock message={recent.error} onRetry={recent.refetch} />
        ) : recent.loading ? (
          <div className="p-4">
            <LoadingBlock label="Loading recent tickets" />
          </div>
        ) : (
          <TicketTable
            tickets={recent.data ?? []}
            showDepartment
            showAssignee={profile.role !== "student"}
            emptyTitle={
              profile.role === "student"
                ? "You have not reported anything yet"
                : "No tickets in the queue"
            }
            emptyDescription={
              profile.role === "student"
                ? "Report a maintenance, IT or network issue and it will be tracked here."
                : "Tickets routed to you will appear here as soon as they are created."
            }
          />
        )}
      </Panel>
    </>
  );
}
