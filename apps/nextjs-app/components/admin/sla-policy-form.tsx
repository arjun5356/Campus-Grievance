"use client";

import { saveCategorySla } from "@/app/(app)/admin/sla/actions";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Input } from "@/components/ui/field";
import { PRIORITY_LABELS, TICKET_PRIORITIES } from "@/lib/constants";

export function SlaPolicyForm({
  categoryId,
  categoryName,
  categorySlug,
  hours,
}: {
  categoryId: string;
  categoryName: string;
  categorySlug: string;
  hours: Record<string, number>;
}) {
  return (
    <ActionForm
      action={saveCategorySla}
      hidden={{ category_id: categoryId }}
      errorClassName="col-span-full"
      className="grid grid-cols-[minmax(150px,1fr)_repeat(4,minmax(64px,84px))_auto] items-end gap-2 border-b border-line px-4 py-2.5 last:border-0"
    >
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
          <Input
            id={`${categoryId}-${priority}`}
            name={priority}
            type="number"
            min={1}
            max={720}
            step={1}
            defaultValue={hours[priority] ?? 120}
            aria-label={`${PRIORITY_LABELS[priority]} resolution hours`}
            className="h-8 py-0 text-[12.5px]"
            required
          />
        </div>
      ))}

      <SubmitButton size="sm" pendingLabel="Saving…">
        Save
      </SubmitButton>
    </ActionForm>
  );
}
