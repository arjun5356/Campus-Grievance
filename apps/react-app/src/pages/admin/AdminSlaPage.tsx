import { useState } from "react";
import {
  Button,
  EmptyState,
  ErrorBlock,
  LoadingBlock,
  PageHeader,
  Panel,
  StatStrip,
} from "@/components/common/ui";
import { useAdminCategories, useSlaPolicies } from "@/hooks/queries";
import { usePageTitle } from "@/hooks/usePageTitle";
import { saveCategorySla } from "@/services/admin";
import { PRIORITY_LABELS, TICKET_PRIORITIES } from "@/utils/constants";
import type { SlaPolicy, TicketPriority } from "@/types";

function SlaPolicyRow({
  categoryId,
  categoryName,
  categorySlug,
  hours,
  onSaved,
}: {
  categoryId: string;
  categoryName: string;
  categorySlug: string;
  hours: Record<string, number>;
  onSaved: () => void;
}) {
  const [values, setValues] = useState<Record<TicketPriority, string>>({
    low: String(hours.low ?? 120),
    medium: String(hours.medium ?? 72),
    high: String(hours.high ?? 24),
    urgent: String(hours.urgent ?? 4),
  });
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSave() {
    setError(null);
    const numbers = {} as Record<TicketPriority, number>;
    for (const priority of TICKET_PRIORITIES) {
      const value = Number(values[priority]);
      if (!Number.isFinite(value) || value < 1 || value > 720) {
        setError("Every window must be between 1 and 720 hours.");
        return;
      }
      numbers[priority] = Math.round(value);
    }

    setPending(true);
    try {
      await saveCategorySla(categoryId, numbers);
      onSaved();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not save the policy.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="grid grid-cols-[minmax(150px,1fr)_repeat(4,minmax(64px,84px))_auto] items-end gap-2 border-b border-line px-4 py-2.5 last:border-0">
      <div className="pb-1.5">
        <p className="text-[13px] font-medium text-ink">{categoryName}</p>
        <p className="font-mono text-[11px] text-muted">{categorySlug}</p>
      </div>

      {TICKET_PRIORITIES.map((priority) => (
        <div key={priority}>
          <label
            htmlFor={`${categoryId}-${priority}`}
            className="mb-1 block text-[11px] font-medium text-muted"
          >
            {PRIORITY_LABELS[priority]}
          </label>
          <input
            id={`${categoryId}-${priority}`}
            type="number"
            min={1}
            max={720}
            step={1}
            value={values[priority]}
            onChange={(event) =>
              setValues((current) => ({
                ...current,
                [priority]: event.target.value,
              }))
            }
            aria-label={`${PRIORITY_LABELS[priority]} resolution hours`}
            className="h-8 w-full rounded-md border border-line-strong bg-surface px-2 text-[12.5px] outline-none focus:border-accent focus:ring-2 focus:ring-accent/15"
            required
          />
        </div>
      ))}

      <Button size="sm" onClick={handleSave} disabled={pending}>
        {pending ? "Saving…" : "Save"}
      </Button>

      {error && (
        <p className="col-span-full text-[11.5px] text-danger">{error}</p>
      )}
    </div>
  );
}

export default function AdminSlaPage() {
  usePageTitle("SLA policies");
  const categories = useAdminCategories();
  const policies = useSlaPolicies();

  const categoryRows = categories.data ?? [];
  const policyRows: SlaPolicy[] = policies.data ?? [];

  const hoursByCategory = new Map<string, Record<string, number>>();
  for (const policy of policyRows) {
    const current = hoursByCategory.get(policy.category_id) ?? {};
    current[policy.priority] = policy.resolution_hours;
    hoursByCategory.set(policy.category_id, current);
  }

  const urgentHours = policyRows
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
          {
            label: "Categories",
            value: categoryRows.length,
            hint: "Routing categories",
          },
          {
            label: "Policy rows",
            value: policyRows.length,
            hint: "Category × priority",
          },
          {
            label: "Fastest urgent",
            value: urgentHours.length > 0 ? `${Math.min(...urgentHours)}h` : "—",
            hint: "Across all categories",
          },
          {
            label: "Longest urgent",
            value: urgentHours.length > 0 ? `${Math.max(...urgentHours)}h` : "—",
            hint: "Across all categories",
          },
        ]}
      />

      <Panel
        title="Resolution windows (hours)"
        description="Allowed range is 1–720 hours. These values are applied from the ticket's original creation time, including after a priority change."
        flush
      >
        {categories.error || policies.error ? (
          <ErrorBlock
            message={categories.error ?? policies.error ?? "Could not load policies."}
            onRetry={() => {
              categories.refetch();
              policies.refetch();
            }}
          />
        ) : categories.loading || policies.loading ? (
          <div className="p-4">
            <LoadingBlock label="Loading SLA policies" />
          </div>
        ) : categoryRows.length === 0 ? (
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
                <SlaPolicyRow
                  key={category.id}
                  categoryId={category.id}
                  categoryName={category.name}
                  categorySlug={category.slug}
                  hours={hoursByCategory.get(category.id) ?? {}}
                  onSaved={() => {
                    categories.refetch();
                    policies.refetch();
                  }}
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
            ticket's deadline.
          </p>
          <p>
            A priority change by staff or an administrator recalculates the
            deadline from the original creation time using the new priority's
            window. Timestamps are stored with timezone, and all interface dates
            are shown in Asia/Kolkata.
          </p>
        </div>
      </Panel>
    </>
  );
}
