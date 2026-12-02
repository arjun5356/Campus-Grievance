import Link from "next/link";
import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/session";
import { getReferenceData } from "@/lib/queries/tickets";
import { PageHeader } from "@/components/ui/page-header";
import { Panel } from "@/components/ui/panel";
import { buttonClass } from "@/components/ui/button";
import { TicketForm } from "@/components/tickets/ticket-form";

export const metadata: Metadata = { title: "New ticket" };

export default async function NewTicketPage() {
  const [, reference] = await Promise.all([
    requireRole(["student", "staff"]),
    getReferenceData(),
  ]);

  return (
    <>
      <PageHeader
        title="New ticket"
        description="Report a maintenance, IT, hostel or academic issue. The ticket is routed to the responsible department automatically."
        actions={
          <Link
            href="/tickets"
            prefetch={false}
            className={buttonClass("secondary", "sm")}
          >
            Cancel
          </Link>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <Panel title="Complaint details">
          <TicketForm
            categories={reference.categories}
            locations={reference.locations}
          />
        </Panel>

        <aside className="space-y-4">
          <Panel title="How routing works">
            <ol className="space-y-3 text-[12.5px] leading-5 text-ink-soft">
              <li>
                <span className="font-medium text-ink">1. Category sets the department.</span>{" "}
                Each category has a default owner; “Other” is triaged by the
                facilities office.
              </li>
              <li>
                <span className="font-medium text-ink">2. Priority sets the deadline.</span>{" "}
                Lower priority tickets are not ignored — they simply have a
                longer resolution window.
              </li>
              <li>
                <span className="font-medium text-ink">3. Deadlines are tracked.</span>{" "}
                Overdue tickets surface in department queues and escalations.
              </li>
            </ol>
          </Panel>

          <Panel title="Before you submit">
            <ul className="space-y-2 text-[12.5px] leading-5 text-ink-soft">
              <li>Check that the issue is not already reported on your ticket list.</li>
              <li>Include the room or floor if the problem is inside a building.</li>
              <li>Mark safety hazards and outages as high or urgent.</li>
            </ul>
          </Panel>
        </aside>
      </div>
    </>
  );
}
