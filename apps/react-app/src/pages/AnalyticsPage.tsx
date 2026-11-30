import { useSearchParams } from "react-router-dom";
import {
  Badge,
  EmptyState,
  ErrorBlock,
  LoadingBlock,
  PageHeader,
  Panel,
  RangeTabs,
  StatStrip,
} from "@/components/common/ui";
import { Table, TBody, TD, TH, THead, TR } from "@/components/common/table";
import { CountBarChart, TicketVolumeChart } from "@/components/common/Charts";
import { useAuth } from "@/context/auth-context";
import { useTicketAnalytics } from "@/hooks/queries";
import { usePageTitle } from "@/hooks/usePageTitle";
import {
  ANALYTICS_RANGES,
  PRIORITY_LABELS,
  STATUS_LABELS,
  type AnalyticsRange,
} from "@/utils/constants";
import { formatHours, formatPercent } from "@/utils/format";
import type { BreakdownRow } from "@/types";

function parseDays(value: string | null): AnalyticsRange {
  const parsed = Number(value);
  return (ANALYTICS_RANGES as readonly number[]).includes(parsed)
    ? (parsed as AnalyticsRange)
    : 30;
}

function BreakdownTable({
  rows,
  label,
}: {
  rows: BreakdownRow[];
  label: string;
}) {
  if (rows.length === 0) {
    return <EmptyState title={`No ${label.toLowerCase()} data`} />;
  }

  return (
    <Table minWidth="min-w-[720px]">
      <THead>
        <tr>
          <TH>{label}</TH>
          <TH align="right">Created</TH>
          <TH align="right">Completed</TH>
          <TH align="right">Avg resolution</TH>
          <TH align="right">Within SLA</TH>
        </tr>
      </THead>
      <TBody>
        {rows.map((row) => (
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
  );
}

export default function AnalyticsPage() {
  usePageTitle("Analytics");
  const { profile } = useAuth();
  const [params, setParams] = useSearchParams();
  const days = parseDays(params.get("days"));
  const analytics = useTicketAnalytics(days);

  if (!profile) return null;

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
          <RangeTabs
            values={ANALYTICS_RANGES}
            value={days}
            onChange={(next) => {
              const updated = new URLSearchParams(params);
              updated.set("days", String(next));
              setParams(updated);
            }}
          />
        }
      />

      {analytics.error ? (
        <ErrorBlock message={analytics.error} onRetry={analytics.refetch} />
      ) : analytics.loading || !analytics.data ? (
        <LoadingBlock label="Loading analytics" />
      ) : (
        <>
          <StatStrip
            items={[
              {
                label: "Created",
                value: analytics.data.totalCreated,
                hint: `In the last ${days} days`,
              },
              {
                label: "Resolved",
                value: analytics.data.totalResolved,
                hint: "Completed in the period",
              },
              {
                label: "Avg resolution",
                value: formatHours(analytics.data.avgResolutionHours),
                hint: "From creation to resolution",
              },
              {
                label: "SLA compliance",
                value: formatPercent(analytics.data.compliance, 0),
                hint:
                  analytics.data.complianceSample > 0
                    ? `${analytics.data.complianceSample} completed tickets`
                    : "No completed tickets",
              },
              {
                label: "Overdue now",
                value: (
                  <span
                    className={
                      analytics.data.overdueOpen > 0 ? "text-danger" : undefined
                    }
                  >
                    {analytics.data.overdueOpen}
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
            <TicketVolumeChart data={analytics.data.volume} />
          </Panel>

          <div className="grid gap-6 lg:grid-cols-2">
            <Panel
              title="Current status"
              description="Status of tickets created in the period."
            >
              <CountBarChart
                data={analytics.data.statusBreakdown.map((row) => ({
                  label: STATUS_LABELS[row.status],
                  value: row.count,
                }))}
                emptyTitle="No tickets created in this period"
                height={200}
              />
            </Panel>

            <Panel title="Priority mix" description="Priority assigned at submission.">
              <CountBarChart
                data={analytics.data.priorityBreakdown.map((row) => ({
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
            <BreakdownTable rows={analytics.data.categoryRows} label="Category" />
          </Panel>

          {profile.role === "admin" && (
            <Panel
              title="Performance by department"
              description="Departments are set by the ticket category and can be reassigned during triage."
              flush
            >
              <BreakdownTable
                rows={analytics.data.departmentRows}
                label="Department"
              />
            </Panel>
          )}

          <p className="text-[11.5px] leading-5 text-muted">
            Resolution time is measured from creation to the first resolution.
            SLA compliance compares that timestamp with the deadline snapshotted
            onto the ticket when it was created; later policy changes do not
            rewrite history.
          </p>
        </>
      )}
    </>
  );
}
