import Link from "next/link";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { getReferenceData } from "@/lib/queries/tickets";
import { PageHeader } from "@/components/ui/page-header";
import { Panel } from "@/components/ui/panel";
import { buttonClass } from "@/components/ui/button";
import { MeasurementForm } from "@/components/network/measurement-form";

export const metadata: Metadata = { title: "Report network quality" };

export default async function NetworkReportPage() {
  const [, reference] = await Promise.all([
    requireUser(),
    getReferenceData(),
  ]);

  return (
    <>
      <PageHeader
        title="Report network quality"
        description="Submit a speed test result from a specific campus location. Reports are averaged with others to build the campus network picture."
        actions={
          <Link
            href="/network"
            prefetch={false}
            className={buttonClass("secondary", "sm")}
          >
            Back to network health
          </Link>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <Panel title="Measurement details">
          <MeasurementForm locations={reference.locations} />
        </Panel>

        <aside className="space-y-4">
          <Panel title="How to measure">
            <ol className="space-y-3 text-[12.5px] leading-5 text-ink-soft">
              <li>
                <span className="font-medium text-ink">1. Connect to campus network.</span>{" "}
                Use the Wi-Fi or wired connection you want to report, not mobile
                data.
              </li>
              <li>
                <span className="font-medium text-ink">2. Run a speed test.</span>{" "}
                Use a public test such as fast.com or speedtest.net and note
                download, upload, latency and packet loss.
              </li>
              <li>
                <span className="font-medium text-ink">3. Submit while in place.</span>{" "}
                Report the building and as precise a location as you can.
              </li>
            </ol>
          </Panel>

          <Panel title="What happens next">
            <p className="text-[12.5px] leading-5 text-ink-soft">
              Your report is stored against your account and included in
              location averages. Network staff use repeated reports to spot
              areas with persistent problems. Individual reports are not a
              substitute for a maintenance ticket — report a fault through the
              ticket system if the connection is unusable.
            </p>
          </Panel>
        </aside>
      </div>
    </>
  );
}
