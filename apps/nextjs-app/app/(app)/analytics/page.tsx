import Link from "next/link";
import type { Metadata } from "next";
import { requireStaffOrAdmin } from "@/lib/auth/session";
import { getTicketAnalytics } from "@/lib/queries/analytics";
import { ANALYTICS_RANGES, PRIORITY_LABELS, STATUS_LABELS } from "@/lib/constants";
import { PageHeader, StatStrip } from "@/components/ui/page-header";
import { Panel } from "@/components/ui/panel";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { TBody, TD, TH, THead, TR, Table } from "@/components/ui/table";
import { CountBarChart, TicketVolumeChart } from "@/components/charts/charts";
import { formatHours, formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Analytics" };

function parseDays(value: string | undefined): number {
  const parsed = Number(value);
  return (ANALYTICS_RANGES as readonly number[]).includes(parsed) ? parsed : 30;
}

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ days?: string }>;
}) {
  const { profile } = await requireStaffOrAdmin();
  const params = await searchParams;
  const days = parseDays(params.days);
  const analytics = await getTicketAnalytics(days);

  return (
    <>
      <PageHeader
        title={profile.role === "staff" ? "Department analytics" : "Analytics"}
        description={
          profile.role === "staff"
            ? "Ticket volume, resolution time and SLA compliance for your department."
            : "Campus-wide ticket volume, response performance and SLA compliance."
        }
        actions={
          <div
            role="group"
            aria-label="Reporting period"
            className="inline-flex overflow-hidden rounded-sm border border-line-strong"
          >
            {ANALYTICS_RANGES.map((range) => (
              <Link
                key={range}
                href={`/analytics?days=${range}`}
                className={cn(
                  "border-r border-line-strong px-2.5 py-1 text-[12px] font-medium last:border-r-0",
                  range === days
                    ? "bg-accent text-white"
                    : "bg-surface text-ink-soft hover:bg-canvas",
                )}
                aria-current={range === days ? "true" : undefined}
              >
                {range} days
              </Link>
            ))}
          </div>
        }
      />

      <StatStrip
        items={[
          { label: "Created", value: analytics.totalCreated, hint: `In the last ${days} days` },
          {
            label: "Resolved",
            value: analytics.totalResolved,
            hint: "Completed in the period",
          },
          {
            label: "Avg resolution",
            value: formatHours(analytics.avgResolutionHours),
            hint: "From creation to resolution",
          },
          {
            label: "SLA compliance",
            value: formatPercent(analytics.compliance, 0),
            hint:
              analytics.complianceSample > 0
                ? `${analytics.complianceSample} completed tickets`
                : "No completed tickets",
          },
          {
            label: "Overdue now",
            value: (
              <span className={analytics.overdueOpen > 0 ? "text-danger" : undefined}>
                {analytics.overdueOpen}
              </span>
            ),
            hint: "Active, created in period",
          },
        ]}
      />

      <Panel
        title="Ticket volume"
        description={`Tickets created and resolved per day over the last ${days} days.`}
      >
        <TicketVolumeChart data={analytics.volume} />
      </Panel>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Current status" description="Status of tickets created in the period.">
          <CountBarChart
            data={analytics.statusBreakdown.map((row) => ({
              label: STATUS_LABELS[row.status],
              value: row.count,
            }))}
            emptyTitle="No tickets created in this period"
            height={200}
          />
        </Panel>

        <Panel title="Priority mix" description="Priority assigned at submission.">
          <CountBarChart
            data={analytics.priorityBreakdown.map((row) => ({
              label: PRIORITY_LABELS[row.priority],
              value: row.count,
            }))}
            emptyTitle="No tickets created in this period"
            height={200}
          />
        </Panel>
      </div>

      <Panel
        title="Resolution performance by category"
        description="Average time to resolution and share of completed tickets finished within SLA."
        flush
      >
        {analytics.categoryRows.length === 0 ? (
          <EmptyState
            title="No category data"
            description="Category performance appears once tickets are created."
          />
        ) : (
          <Table minWidth="min-w-[720px]">
            <THead>
              <tr>
                <TH>Category</TH>
                <TH align="right">Created</TH>
                <TH align="right">Completed</TH>
                <TH align="right">Avg resolution</TH>
                <TH align="right">Within SLA</TH>
              </tr>
            </THead>
            <TBody>
              {analytics.categoryRows.map((row) => (
                <TR key={row.key}>
                  <TD>
                    <span className="text-[13px] font-medium text-ink">{row.label}</span>
                  </TD>
                  <TD align="right">{row.count}</TD>
                  <TD align="right">{row.sample}</TD>
                  <TD align="right">{formatHours(row.avgResolutionHours)}</TD>
                  <TD align="right">
                    {row.complianceRate === null ? (
                      <span className="text-muted">—</span>
                    ) : (
                      <Badge
                        tone={
                          row.complianceRate >= 90
                            ? "positive"
                            : row.complianceRate >= 70
                              ? "warn"
                              : "danger"
                        }
                      >
                        {formatPercent(row.complianceRate, 0)}
                      </Badge>
                    )}
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
      </Panel>

      {profile.role === "admin" && (
        <Panel
          title="Performance by department"
          description="Departments are set by the ticket category and can be reassigned during triage."
          flush
        >
          {analytics.departmentRows.length === 0 ? (
            <EmptyState title="No department data" />
          ) : (
            <Table minWidth="min-w-[720px]">
              <THead>
                <tr>
                  <TH>Department</TH>
                  <TH align="right">Created</TH>
                  <TH align="right">Completed</TH>
                  <TH align="right">Avg resolution</TH>
                  <TH align="right">Within SLA</TH>
                </tr>
              </THead>
              <TBody>
                {analytics.departmentRows.map((row) => (
                  <TR key={row.key}>
                    <TD>
                      <span className="text-[13px] font-medium text-ink">{row.label}</span>
                    </TD>
                    <TD align="right">{row.count}</TD>
                    <TD align="right">{row.sample}</TD>
                    <TD align="right">{formatHours(row.avgResolutionHours)}</TD>
                    <TD align="right">
                      {row.complianceRate === null ? (
                        <span className="text-muted">—</span>
                      ) : (
                        <Badge
                          tone={
                            row.complianceRate >= 90
                              ? "positive"
                              : row.complianceRate >= 70
                                ? "warn"
                                : "danger"
                          }
                        >
                          {formatPercent(row.complianceRate, 0)}
                        </Badge>
                      )}
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          )}
        </Panel>
      )}

      <p className="text-[11.5px] leading-5 text-muted">
        Resolution time is measured from creation to the first resolution. SLA
        compliance compares that timestamp with the deadline snapshotted onto the
        ticket when it was created; later policy changes do not rewrite history.
      </p>
    </>
  );
}
