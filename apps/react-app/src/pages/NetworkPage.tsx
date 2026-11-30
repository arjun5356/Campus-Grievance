import { Link, useSearchParams } from "react-router-dom";
import { Plus } from "lucide-react";
import {
  Alert,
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
import {
  CountBarChart,
  LatencyLossChart,
  SpeedComparisonChart,
} from "@/components/common/Charts";
import { useAuth } from "@/context/auth-context";
import { useNetworkAnalytics, useRecentMeasurements } from "@/hooks/queries";
import { usePageTitle } from "@/hooks/usePageTitle";
import {
  ANALYTICS_RANGES,
  CONNECTION_LABELS,
  ISSUE_LABELS,
  MIN_NETWORK_SAMPLES,
  type AnalyticsRange,
} from "@/utils/constants";
import { formatDateTime, formatMbps, formatPercent } from "@/utils/format";
import { qualityBand } from "@/utils/network";
import { buttonClass } from "@/components/common/buttonClass";

function parseDays(value: string | null): AnalyticsRange {
  const parsed = Number(value);
  return (ANALYTICS_RANGES as readonly number[]).includes(parsed)
    ? (parsed as AnalyticsRange)
    : 30;
}

export default function NetworkPage() {
  usePageTitle("Network health");
  const { profile } = useAuth();
  const [params, setParams] = useSearchParams();
  const days = parseDays(params.get("days"));
  const analytics = useNetworkAnalytics(days);
  const recent = useRecentMeasurements(10);
  const submitted = params.get("submitted") === "1";

  if (!profile) return null;

  const data = analytics.data;
  const reportingLocations = (data?.locations ?? []).filter(
    (row) => row.submissions > 0,
  );
  const busiestLocations = [...reportingLocations]
    .sort((a, b) => b.submissions - a.submissions)
    .slice(0, 8);
  const speedRows = busiestLocations.map((row) => ({
    label: row.location_name,
    download: row.avg_download ?? 0,
    upload: row.avg_upload ?? 0,
  }));
  const latencyRows = busiestLocations.map((row) => ({
    label: row.location_name,
    latency: row.avg_latency ?? 0,
    loss: row.avg_packet_loss ?? 0,
  }));
  const issueRows = (data?.issues ?? []).map((row) => ({
    label: ISSUE_LABELS[row.issue_type],
    value: row.submissions,
  }));

  return (
    <>
      <PageHeader
        title="Network health"
        description="Campus network quality built from user-submitted speed tests. Figures are averages of self-reported measurements, not continuous monitoring."
        actions={
          <div className="flex items-center gap-2">
            <RangeTabs
              values={ANALYTICS_RANGES}
              value={days}
              onChange={(next) => {
                const updated = new URLSearchParams(params);
                updated.set("days", String(next));
                updated.delete("submitted");
                setParams(updated);
              }}
            />
            <Link to="/network/report" className={buttonClass("primary", "sm")}>
              <Plus className="h-3.5 w-3.5" />
              Report a speed test
            </Link>
          </div>
        }
      />

      {submitted && (
        <Alert tone="success">
          Thank you — your measurement was recorded and will be included in the
          campus averages.
        </Alert>
      )}

      {analytics.error ? (
        <ErrorBlock message={analytics.error} onRetry={analytics.refetch} />
      ) : analytics.loading || !data ? (
        <LoadingBlock label="Loading network analytics" />
      ) : (
        <>
          <StatStrip
            items={[
              {
                label: "Submissions",
                value: data.overview.submissions,
                hint: `Last ${days} days`,
              },
              {
                label: "Avg download",
                value:
                  data.overview.avg_download === null
                    ? "—"
                    : `${formatMbps(data.overview.avg_download)} Mbps`,
                hint: "Across all reports",
              },
              {
                label: "Avg upload",
                value:
                  data.overview.avg_upload === null
                    ? "—"
                    : `${formatMbps(data.overview.avg_upload)} Mbps`,
                hint: "Across all reports",
              },
              {
                label: "Avg latency",
                value:
                  data.overview.avg_latency === null
                    ? "—"
                    : `${formatMbps(data.overview.avg_latency)} ms`,
                hint: "Lower is better",
              },
              {
                label: "Locations reporting",
                value: data.overview.locations_reporting,
                hint: `of ${data.locations.length} campus locations`,
              },
            ]}
          />

          <Panel
            title="Quality by location"
            description="Averages are shown only where enough measurements exist to be meaningful. Quality score uses a documented blend of speed, latency and packet loss."
            flush
          >
            {reportingLocations.length === 0 ? (
              <EmptyState
                title="No network measurements yet"
                description="Once students and staff submit speed tests, per-location averages will appear here."
                action={
                  <Link to="/network/report" className={buttonClass("primary", "sm")}>
                    Submit the first measurement
                  </Link>
                }
              />
            ) : (
              <Table minWidth="min-w-[900px]">
                <THead>
                  <tr>
                    <TH>Location</TH>
                    <TH align="right">Reports</TH>
                    <TH align="right">Download</TH>
                    <TH align="right">Upload</TH>
                    <TH align="right">Latency</TH>
                    <TH align="right">Loss</TH>
                    <TH align="right">Quality</TH>
                    <TH align="right">Last report</TH>
                  </tr>
                </THead>
                <TBody>
                  {data.locations.map((row) => {
                    const band = qualityBand(row.avg_quality, row.submissions);
                    return (
                      <TR key={row.location_id}>
                        <TD>
                          <span className="text-[13px] font-medium text-ink">
                            {row.location_name}
                          </span>
                        </TD>
                        <TD align="right">{row.submissions}</TD>
                        <TD align="right">
                          {row.submissions > 0
                            ? `${formatMbps(row.avg_download)} Mbps`
                            : "—"}
                        </TD>
                        <TD align="right">
                          {row.submissions > 0
                            ? `${formatMbps(row.avg_upload)} Mbps`
                            : "—"}
                        </TD>
                        <TD align="right">
                          {row.submissions > 0
                            ? `${formatMbps(row.avg_latency)} ms`
                            : "—"}
                        </TD>
                        <TD align="right">
                          {row.submissions > 0
                            ? formatPercent(row.avg_packet_loss, 1)
                            : "—"}
                        </TD>
                        <TD align="right">
                          {row.submissions >= MIN_NETWORK_SAMPLES &&
                          row.avg_quality !== null ? (
                            <span className="inline-flex items-center gap-2">
                              <span className="num">{row.avg_quality.toFixed(0)}</span>
                              <Badge tone={band.tone}>{band.label}</Badge>
                            </span>
                          ) : (
                            <Badge tone="neutral">Insufficient data</Badge>
                          )}
                        </TD>
                        <TD align="right">
                          <span className="text-[12px] text-muted">
                            {formatDateTime(row.last_reported)}
                          </span>
                        </TD>
                      </TR>
                    );
                  })}
                </TBody>
              </Table>
            )}
          </Panel>

          <div className="grid gap-6 lg:grid-cols-2">
            <Panel
              title="Speed comparison"
              description="Average download and upload by location, for locations with reports."
            >
              <SpeedComparisonChart data={speedRows} />
            </Panel>

            <Panel
              title="Reported issues"
              description="What users say is going wrong, across all submissions in the period."
            >
              <CountBarChart
                data={issueRows}
                emptyTitle="No issues reported"
                height={240}
              />
            </Panel>
          </div>

          <Panel
            title="Latency and packet loss"
            description="Average round-trip latency (left axis) and packet loss (right axis) for the busiest reporting locations."
          >
            <LatencyLossChart data={latencyRows} />
          </Panel>

          <Panel
            title={
              profile.role === "student"
                ? "Your recent reports"
                : "Recent submissions"
            }
            description="The latest individual measurements. Every row is a user report."
            flush
          >
            {recent.error ? (
              <ErrorBlock message={recent.error} onRetry={recent.refetch} />
            ) : recent.loading ? (
              <div className="p-4">
                <LoadingBlock label="Loading recent reports" />
              </div>
            ) : (recent.data ?? []).length === 0 ? (
              <EmptyState
                title="No submissions yet"
                description="Speed tests submitted through the report form appear here."
              />
            ) : (
              <Table minWidth="min-w-[860px]">
                <THead>
                  <tr>
                    <TH>Reported</TH>
                    <TH>Location</TH>
                    <TH>Connection</TH>
                    <TH>Issue</TH>
                    <TH align="right">Down</TH>
                    <TH align="right">Up</TH>
                    <TH align="right">Latency</TH>
                    <TH align="right">Loss</TH>
                    <TH align="right">Score</TH>
                  </tr>
                </THead>
                <TBody>
                  {(recent.data ?? []).map((row) => {
                    const band = qualityBand(row.quality_score, 3);
                    return (
                      <TR key={row.id}>
                        <TD>
                          <span className="whitespace-nowrap text-[12px] text-muted">
                            {formatDateTime(row.measured_at)}
                          </span>
                          {profile.role !== "student" &&
                            row.submitter?.full_name && (
                              <span className="mt-0.5 block text-[11px] text-faint">
                                {row.submitter.full_name}
                              </span>
                            )}
                        </TD>
                        <TD>
                          <span className="text-[12.5px] text-ink">
                            {row.location?.name ?? "Unknown"}
                          </span>
                          {row.location_detail && (
                            <span className="mt-0.5 block text-[11px] text-muted">
                              {row.location_detail}
                            </span>
                          )}
                        </TD>
                        <TD>
                          <span className="text-[12.5px]">
                            {CONNECTION_LABELS[row.connection_type]}
                          </span>
                        </TD>
                        <TD>
                          <span className="text-[12.5px]">
                            {ISSUE_LABELS[row.issue_type]}
                          </span>
                        </TD>
                        <TD align="right">{formatMbps(row.download_mbps)}</TD>
                        <TD align="right">{formatMbps(row.upload_mbps)}</TD>
                        <TD align="right">{formatMbps(row.latency_ms)}</TD>
                        <TD align="right">{formatPercent(row.packet_loss_pct, 1)}</TD>
                        <TD align="right">
                          <Badge tone={band.tone}>{band.label}</Badge>
                        </TD>
                      </TR>
                    );
                  })}
                </TBody>
              </Table>
            )}
          </Panel>

          <Panel title="How the quality score is calculated">
            <div className="grid gap-4 text-[12.5px] leading-5 text-ink-soft sm:grid-cols-2">
              <p>
                Each measurement is scored from 0 to 100 using four weighted
                components: download speed (40 points, capped at 100 Mbps), upload
                speed (20 points, capped at 50 Mbps), latency (25 points, best
                below 20 ms) and packet loss (15 points, best at 0%).
              </p>
              <p>
                Scores of 75 or above are shown as{" "}
                <span className="font-medium text-positive">Good</span>, 45–74 as{" "}
                <span className="font-medium text-warn">Fair</span>, and below 45
                as <span className="font-medium text-danger">Poor</span>. Location
                averages are only banded once at least three measurements exist in
                the selected period.
              </p>
            </div>
            <p className="mt-3 border-t border-line pt-3 text-[11.5px] leading-4 text-muted">
              Network reports are self-selected: people are more likely to submit
              a test when something is wrong, so averages may understate typical
              performance. Values are not automatically validated against
              monitoring equipment.
            </p>
          </Panel>
        </>
      )}
    </>
  );
}
