"use client";

import { saveCategoryRouting } from "@/app/(app)/admin/departments/actions";
import { ActionForm, SubmitButton } from "@/react/components/ui/action-form";
import { Select } from "@/react/components/ui/field";

export function CategoryRoutingForm({
  categoryId,
  defaultDepartmentId,
  isActive,
  departments,
}) {
  return (
    <ActionForm
      action={saveCategoryRouting}
      hidden={{ id: categoryId }}
      className="flex flex-wrap items-center gap-2"
    >
      <Select
        name="default_department_id"
        defaultValue={defaultDepartmentId ?? ""}
        aria-label="Default department"
        className="h-8 w-48 py-0 text-[12.5px]"
      >
        <option value="">Awaiting triage</option>
        {departments
          .filter((department) => department.is_active)
          .map((department) => (
          <option key={department.id} value={department.id}>
            {department.name}
          </option>
        ))}
      </Select>

      <label className="flex h-8 items-center gap-1.5 text-[12px] text-muted">
        <input
          type="checkbox"
          name="is_active"
          defaultChecked={isActive}
          className="h-3.5 w-3.5 accent-accent"
        />
        Active
      </label>

      <SubmitButton size="sm" pendingLabel="Saving…">
        Save
      </SubmitButton>
    </ActionForm>
  );
}
