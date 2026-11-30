"use client";

import { useActionState } from "react";
import { saveDepartment } from "@/app/(app)/admin/departments/actions";
import { SubmitButton } from "@/components/ui/action-form";
import { Alert } from "@/components/ui/empty-state";
import { Field, Input, Textarea } from "@/components/ui/field";
import type { Department } from "@/lib/types";

export function DepartmentForm({
  department,
}: {
  department?: Department;
}) {
  const [state, action] = useActionState(saveDepartment, null);

  return (
    <form action={action} className="space-y-4">
      {department && <input type="hidden" name="id" value={department.id} />}
      {state?.error && <Alert>{state.error}</Alert>}
      {state?.success && <Alert tone="success">{state.success}</Alert>}

      <div className="grid gap-4 sm:grid-cols-[120px_minmax(0,1fr)]">
        <Field
          label="Code"
          htmlFor="code"
          required
          hint="2–8 letters."
          error={state?.fieldErrors?.code}
        >
          <Input
            id="code"
            name="code"
            defaultValue={department?.code ?? ""}
            maxLength={8}
            placeholder="EST"
            required
          />
        </Field>

        <Field
          label="Name"
          htmlFor="name"
          required
          error={state?.fieldErrors?.name}
        >
          <Input
            id="name"
            name="name"
            defaultValue={department?.name ?? ""}
            maxLength={80}
            placeholder="Estate Maintenance"
            required
          />
        </Field>
      </div>

      <Field
        label="Description"
        htmlFor="description"
        hint="What this team is responsible for. Shown to staff and administrators."
        error={state?.fieldErrors?.description}
      >
        <Textarea
          id="description"
          name="description"
          defaultValue={department?.description ?? ""}
          rows={2}
          maxLength={300}
          placeholder="Civil works, furniture and general upkeep."
        />
      </Field>

      <label className="flex items-center gap-2 text-[12.5px] text-ink-soft">
        <input
          type="checkbox"
          name="is_active"
          defaultChecked={department?.is_active ?? true}
          className="h-3.5 w-3.5 accent-accent"
        />
        Active — available for routing new tickets
      </label>

      <div className="border-t border-line pt-4">
        <SubmitButton variant="primary" pendingLabel="Saving…">
          {department ? "Save department" : "Create department"}
        </SubmitButton>
      </div>
    </form>
  );
}
