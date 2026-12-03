import { createClient } from "@/lib/supabase/server";

function num(value) {
  if (value === null || value === undefined) return null;
  const parsed = Number(value);
  return Number.isNaN(parsed) ? null : parsed;
}

export async function getNetworkAnalytics(days) {
  const supabase = await createClient();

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

  const locations = (
    (locationsResult.data ?? [])
  ).map((row) => ({
    location_id: row.location_id,
    location_name: row.location_name,
    submissions: Number(row.submissions ?? 0),
    avg_download: num(row.avg_download),
    avg_upload: num(row.avg_upload),
    avg_latency: num(row.avg_latency),
    avg_packet_loss: num(row.avg_packet_loss),
    avg_quality: num(row.avg_quality),
    last_reported: (row.last_reported) ?? null,
  }));

  const overviewRow =
    ((overviewResult.data ?? []))[0] ?? {};

  const overview = {
    submissions: Number(overviewRow.submissions ?? 0),
    avg_download: num(overviewRow.avg_download),
    avg_upload: num(overviewRow.avg_upload),
    avg_latency: num(overviewRow.avg_latency),
    avg_packet_loss: num(overviewRow.avg_packet_loss),
    locations_reporting: Number(overviewRow.locations_reporting ?? 0),
  };

  const issues = (
    (issuesResult.data ?? [])
  ).map((row) => ({
    issue_type: row.issue_type,
    submissions: Number(row.submissions ?? 0),
  }));

  return { locations, overview, issues };
}

export async function getRecentMeasurements(
  limit = 20,
) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("network_measurements")
    .select("*, location:locations(name), submitter:profiles(full_name)")
    .order("measured_at", { ascending: false })
    .limit(limit);

  if (error) throw new Error(error.message);
  return (data ?? []);
}
