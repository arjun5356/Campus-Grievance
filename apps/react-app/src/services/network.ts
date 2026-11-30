import { requireSupabase } from "@/services/supabase";
import type {
  MeasurementInput,
} from "@/utils/validation";
import type {
  NetworkIssueStat,
  NetworkLocationStat,
  NetworkMeasurement,
  NetworkOverview,
} from "@/types";

function num(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const parsed = Number(value);
  return Number.isNaN(parsed) ? null : parsed;
}

export interface NetworkAnalyticsResult {
  locations: NetworkLocationStat[];
  overview: NetworkOverview;
  issues: NetworkIssueStat[];
}

export async function getNetworkAnalytics(
  days: number,
): Promise<NetworkAnalyticsResult> {
  const supabase = requireSupabase();

  const [locationsResult, overviewResult, issuesResult] = await Promise.all([
    supabase.rpc("network_location_stats", { p_days: days }),
    supabase.rpc("network_overview", { p_days: days }),
    supabase.rpc("network_issue_stats", { p_days: days }),
  ]);

  if (locationsResult.error || overviewResult.error || issuesResult.error) {
    throw new Error(
      locationsResult.error?.message ??
        overviewResult.error?.message ??
        issuesResult.error?.message ??
        "Could not load network analytics.",
    );
  }

  const locations: NetworkLocationStat[] = (
    (locationsResult.data ?? []) as Array<Record<string, unknown>>
  ).map((row) => ({
    location_id: row.location_id as string,
    location_name: row.location_name as string,
    submissions: Number(row.submissions ?? 0),
    avg_download: num(row.avg_download),
    avg_upload: num(row.avg_upload),
    avg_latency: num(row.avg_latency),
    avg_packet_loss: num(row.avg_packet_loss),
    avg_quality: num(row.avg_quality),
    last_reported: (row.last_reported as string | null) ?? null,
  }));

  const overviewRow =
    ((overviewResult.data ?? []) as Array<Record<string, unknown>>)[0] ?? {};

  const overview: NetworkOverview = {
    submissions: Number(overviewRow.submissions ?? 0),
    avg_download: num(overviewRow.avg_download),
    avg_upload: num(overviewRow.avg_upload),
    avg_latency: num(overviewRow.avg_latency),
    avg_packet_loss: num(overviewRow.avg_packet_loss),
    locations_reporting: Number(overviewRow.locations_reporting ?? 0),
  };

  const issues: NetworkIssueStat[] = (
    (issuesResult.data ?? []) as Array<Record<string, unknown>>
  ).map((row) => ({
    issue_type: row.issue_type as NetworkIssueStat["issue_type"],
    submissions: Number(row.submissions ?? 0),
  }));

  return { locations, overview, issues };
}

export async function getRecentMeasurements(
  limit = 20,
): Promise<NetworkMeasurement[]> {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from("network_measurements")
    .select("*, location:locations(name), submitter:profiles(full_name)")
    .order("measured_at", { ascending: false })
    .limit(limit);

  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as NetworkMeasurement[];
}

export async function submitMeasurement(
  input: MeasurementInput,
  userId: string,
): Promise<void> {
  const supabase = requireSupabase();
  const { error } = await supabase.from("network_measurements").insert({
    submitted_by: userId,
    location_id: input.location_id,
    location_detail: input.location_detail,
    connection_type: input.connection_type,
    issue_type: input.issue_type,
    download_mbps: input.download_mbps,
    upload_mbps: input.upload_mbps,
    latency_ms: input.latency_ms,
    packet_loss_pct: input.packet_loss_pct,
    description: input.description,
  });

  if (error) throw new Error(error.message);
}
