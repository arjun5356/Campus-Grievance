import { requireStaffOrAdmin } from "@/lib/auth/session";
import { getTicketAnalytics } from "@/lib/queries/analytics";
import { parseAnalyticsDays } from "@/lib/constants";
import { AnalyticsView } from "@/react/views/analytics/analytics-view";

export const metadata = { title: "Analytics" };

export default async function AnalyticsPage({ searchParams }) {
  const { profile } = await requireStaffOrAdmin();
  const params = await searchParams;
  const days = parseAnalyticsDays(params.days);
  const analytics = await getTicketAnalytics(days);

  return (
    <AnalyticsView
      profile={profile}
      days={days}
      analytics={analytics}
    />
  );
}
