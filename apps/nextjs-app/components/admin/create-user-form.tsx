"use client";

import { useActionState, useState } from "react";
import { createManagedUser } from "@/app/(app)/admin/users/actions";
import { SubmitButton } from "@/components/ui/action-form";
import { Alert } from "@/components/ui/empty-state";
import { Field, Input, Select } from "@/components/ui/field";
import type { Department } from "@/lib/types";

export function CreateUserForm({ departments }: { departments: Department[] }) {
  const [state, action] = useActionState(createManagedUser, null);
  const [role, setRole] = useState<"staff" | "admin">("staff");
  const preservedName = state?.values?.full_name ?? "";
  const preservedEmail = state?.values?.email ?? "";
  const preservedDepartment = state?.values?.department_id ?? "";

  return (
    <form action={action} className="space-y-4">
      {state?.error && <Alert>{state.error}</Alert>}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Full name"
          htmlFor="full_name"
          required
          error={state?.fieldErrors?.full_name}
        >
          <Input
            key={`create-name-${preservedName}`}
            id="full_name"
            name="full_name"
            autoComplete="name"
            defaultValue={preservedName}
            maxLength={80}
            required
          />
        </Field>

        <Field
          label="Email address"
          htmlFor="email"
          required
          error={state?.fieldErrors?.email}
        >
          <Input
            key={`create-email-${preservedEmail}`}
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            defaultValue={preservedEmail}
            required
          />
        </Field>

        <Field
          label="Temporary password"
          htmlFor="password"
          required
          hint="At least 8 characters. Share it with the account holder securely."
          error={state?.fieldErrors?.password}
        >
          <Input
            id="password"
            name="password"
            type="password"
            minLength={8}
            autoComplete="new-password"
            required
          />
        </Field>

        <Field
          label="Role"
          htmlFor="role"
          required
          error={state?.fieldErrors?.role}
        >
          <Select
            id="role"
            name="role"
            value={role}
            onChange={(event) => setRole(event.target.value as "staff" | "admin")}
          >
            <option value="staff">Department staff</option>
            <option value="admin">Administrator</option>
          </Select>
        </Field>
      </div>

      {role === "staff" && (
        <Field
          label="Department"
          htmlFor="department_id"
          required
          hint="Staff can only see tickets routed to their own department."
          error={state?.fieldErrors?.department_id}
        >
          <Select
            key={`create-dept-${preservedDepartment}`}
            id="department_id"
            name="department_id"
            defaultValue={preservedDepartment}
            required
          >
            <option value="">Select department</option>
            {departments
              .filter((department) => department.is_active)
              .map((department) => (
                <option key={department.id} value={department.id}>
                  {department.name}
                </option>
              ))}
          </Select>
        </Field>
      )}

      <div className="flex items-center justify-between gap-3 border-t border-line pt-4">
        <p className="max-w-sm text-[11.5px] leading-4 text-muted">
          The account is created confirmed and can sign in immediately. Staff and
          administrator accounts cannot be created through public registration.
        </p>
        <SubmitButton variant="primary" pendingLabel="Creating…">
          Create account
        </SubmitButton>
      </div>
    </form>
  );
}
