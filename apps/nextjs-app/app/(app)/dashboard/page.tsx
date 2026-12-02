import Link from "next/link";
import type { Metadata } from "next";
import { AlertTriangle, Plus } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import {
  getDashboardStats,
  getOverdueTickets,
  getRecentTickets,
} from "@/lib/queries/tickets";
import { PageHeader, StatStrip } from "@/components/ui/page-header";
import { Panel } from "@/components/ui/panel";
import { TicketTable } from "@/components/tickets/ticket-table";
import { buttonClass } from "@/components/ui/button";
import { formatHours, formatPercent } from "@/lib/format";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const [{ profile }, stats, recent, overdue] = await Promise.all([
    requireUser(),
    getDashboardStats(),
    getRecentTickets(6),
    getOverdueTickets(5),
  ]);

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

  const activeCount = stats.open + stats.assigned + stats.inProgress;
  const deadlineHref =
    profile.role === "student" ? "/tickets?sla=overdue" : "/escalations";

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
              className={buttonClass("primary", "sm")}
            >
              <Plus className="h-3.5 w-3.5" />
              New ticket
            </Link>
          ) : (
            <Link
              href="/admin/users"
              prefetch={false}
              className={buttonClass("secondary", "sm")}
            >
              Manage users
            </Link>
          )
        }
      />

      <StatStrip
        items={[
          { label: "Open", value: stats.open, hint: "Awaiting assignment" },
          {
            label: "Assigned",
            value: stats.assigned,
            hint: "Owned, not started",
          },
          { label: "In progress", value: stats.inProgress, hint: "Work underway" },
          {
            label: "Overdue",
            value: (
              <span className={stats.overdue > 0 ? "text-danger" : undefined}>
                {stats.overdue}
              </span>
            ),
            hint: "Past the SLA deadline",
          },
          {
            label: "Resolved · 30d",
            value: stats.resolvedLast30,
            hint:
              stats.avgResolutionHours !== null
                ? `${formatHours(stats.avgResolutionHours)} average`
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
              {activeCount}
            </span>{" "}
            ticket{activeCount === 1 ? "" : "s"} open, assigned or in progress.
          </p>
        </div>
        <div className="rounded-lg border border-line bg-surface px-4 py-3.5">
          <p className="text-[11.5px] font-medium text-muted">
            SLA compliance · 30d
          </p>
          <p className="mt-1 text-[13px] leading-5 text-ink-soft">
            <span className="text-[18px] font-semibold text-ink num">
              {formatPercent(stats.complianceRate, 0)}
            </span>{" "}
            {stats.resolvedSample > 0
              ? `across ${stats.resolvedSample} completed ticket${
                  stats.resolvedSample === 1 ? "" : "s"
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
                  href="/tickets?department=unassigned"
                  prefetch={false}
                  className="text-[17px] font-semibold text-ink underline-offset-2 hover:underline num"
                >
                  {stats.unassigned}
                </Link>{" "}
                open ticket{stats.unassigned === 1 ? "" : "s"} without a
                department.
              </>
            ) : (
              <>
                <span className="text-[17px] font-semibold text-ink num">
                  {stats.overdue}
                </span>{" "}
                overdue,{" "}
                <Link
                  href={deadlineHref}
                  prefetch={false}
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

      {(stats.overdue > 0 || profile.role === "admin") && (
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
              href={deadlineHref}
              prefetch={false}
              className="text-[12.5px] font-medium text-accent underline-offset-2 hover:underline"
            >
              {profile.role === "student" ? "All overdue" : "All escalations"}
            </Link>
          }
          flush
        >
          <TicketTable
            tickets={overdue}
            showDepartment
            showAssignee={profile.role !== "student"}
            emptyTitle="Nothing overdue"
            emptyDescription="Every active ticket is still within its SLA window."
          />
        </Panel>
      )}

      <Panel
        title="Recent tickets"
        description="The latest reported issues visible to your account."
        action={
          <Link
            href="/tickets"
            prefetch={false}
            className="text-[12.5px] font-medium text-accent underline-offset-2 hover:underline"
          >
            View all
          </Link>
        }
        flush
      >
        <TicketTable
          tickets={recent}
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
      </Panel>
    </>
  );
}
