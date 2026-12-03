import { requireUser } from "@/lib/auth/session";
import { getReferenceData } from "@/lib/queries/tickets";
import { NetworkReportView } from "@/react/views/network/network-report-view";

export const metadata = { title: "Report network quality" };

export default async function NetworkReportPage() {
  const [, reference] = await Promise.all([
    requireUser(),
    getReferenceData(),
  ]);

  return <NetworkReportView locations={reference.locations} />;
}
