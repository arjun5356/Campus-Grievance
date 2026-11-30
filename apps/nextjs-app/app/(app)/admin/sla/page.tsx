import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/session";
import {
  listCategoriesForAdmin,
  listSlaPolicies,
} from "@/lib/queries/admin";
import { PRIORITY_LABELS, TICKET_PRIORITIES } from "@/lib/constants";
import { PageHeader, StatStrip } from "@/components/ui/page-header";
import { Panel } from "@/components/ui/panel";
import { SlaPolicyForm } from "@/components/admin/sla-policy-form";
import { EmptyState } from "@/components/ui/empty-state";
import type { Category } from "@/lib/types";

export const metadata: Metadata = { title: "SLA policies" };

export default async function AdminSlaPage() {
  await requireAdmin();
  const [categories, policies] = await Promise.all([
    listCategoriesForAdmin(),
    listSlaPolicies(),
  ]);

  const categoryRows = categories as unknown as Category[];
  const hoursByCategory = new Map<string, Record<string, number>>();
  for (const policy of policies) {
    const current = hoursByCategory.get(policy.category_id) ?? {};
    current[policy.priority] = policy.resolution_hours;
    hoursByCategory.set(policy.category_id, current);
  }

  const urgentHours = policies
    .filter((policy) => policy.priority === "urgent")
    .map((policy) => policy.resolution_hours);

  return (
    <>
      <PageHeader
        title="SLA policies"
        description="Resolution windows by category and priority. New tickets snapshot the current window; changing a policy never rewrites historical deadlines."
      />

      <StatStrip
        items={[
          { label: "Categories", value: categoryRows.length, hint: "Routing categories" },
          { label: "Policy rows", value: policies.length, hint: "Category × priority" },
          {
            label: "Fastest urgent",
            value:
              urgentHours.length > 0 ? `${Math.min(...urgentHours)}h` : "—",
            hint: "Across all categories",
          },
          {
            label: "Longest urgent",
            value:
              urgentHours.length > 0 ? `${Math.max(...urgentHours)}h` : "—",
            hint: "Across all categories",
          },
        ]}
      />

      <Panel
        title="Resolution windows (hours)"
        description="Allowed range is 1–720 hours. These values are applied from the ticket's original creation time, including after a priority change."
        flush
      >
        {categoryRows.length === 0 ? (
          <EmptyState
            title="No categories configured"
            description="Run the seed data or create routing categories before setting SLA windows."
          />
        ) : (
        <div className="overflow-x-auto">
          <div className="min-w-[720px]">
            <div className="grid grid-cols-[minmax(150px,1fr)_repeat(4,minmax(64px,84px))_auto] gap-2 border-b border-line bg-canvas/80 px-4 py-2">
              <span className="text-[11px] font-medium uppercase tracking-wide text-muted">
                Category
              </span>
              {TICKET_PRIORITIES.map((priority) => (
                <span
                  key={priority}
                  className="text-[11px] font-medium uppercase tracking-wide text-muted"
                >
                  {PRIORITY_LABELS[priority]}
                </span>
              ))}
              <span className="text-[11px] font-medium uppercase tracking-wide text-muted">
                Action
              </span>
            </div>

            {categoryRows.map((category) => (
              <SlaPolicyForm
                key={category.id}
                categoryId={category.id}
                categoryName={category.name}
                categorySlug={category.slug}
                hours={hoursByCategory.get(category.id) ?? {}}
              />
            ))}
          </div>
        </div>
        )}
      </Panel>

      <Panel title="How the deadline is calculated">
        <div className="grid gap-4 text-[12.5px] leading-5 text-ink-soft sm:grid-cols-2">
          <p>
            When a ticket is created, the category and priority select an SLA
            policy. The resolution window is copied onto the ticket together with
            a due timestamp, so later policy edits cannot change an existing
            ticket&apos;s deadline.
          </p>
          <p>
            A priority change by staff or an administrator recalculates the
            deadline from the original creation time using the new priority&apos;s
            window. Timestamps are stored with timezone, and all interface dates
            are shown in Asia/Kolkata.
          </p>
        </div>
      </Panel>
    </>
  );
}
