import { requireUser } from "@/lib/auth/session";
import {
  getNetworkAnalytics,
  getRecentMeasurements,
} from "@/lib/queries/network";
import { parseAnalyticsDays } from "@/lib/constants";
import { NetworkView } from "@/react/views/network/network-view";

export const metadata = { title: "Network health" };

export default async function NetworkPage({ searchParams }) {
  const params = await searchParams;
  const days = parseAnalyticsDays(params.days);

  const [{ profile }, analytics, recent] = await Promise.all([
    requireUser(),
    getNetworkAnalytics(days),
    getRecentMeasurements(10),
  ]);

  return (
    <NetworkView
      profile={profile}
      days={days}
      submitted={params.submitted === "1"}
      analytics={analytics}
      recent={recent}
    />
  );
}
