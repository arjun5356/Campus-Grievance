"use client";

import { useActionState, useState } from "react";
import { updateManagedUser } from "@/app/(app)/admin/users/actions";
import { SubmitButton } from "@/components/ui/action-form";
import { Alert } from "@/components/ui/empty-state";
import { Field, Select } from "@/components/ui/field";
import type { Department, Profile, UserRole } from "@/lib/types";

export function UserEditForm({
  profile,
  departments,
  isSelf,
}: {
  profile: Profile;
  departments: Department[];
  isSelf: boolean;
}) {
  const [state, action] = useActionState(updateManagedUser, null);
  const [role, setRole] = useState<UserRole>(profile.role);

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="profile_id" value={profile.id} />
      {state?.error && <Alert>{state.error}</Alert>}
      {state?.success && <Alert tone="success">{state.success}</Alert>}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Role"
          htmlFor="role"
          required
          hint={isSelf ? "You cannot demote your own account." : undefined}
        >
          <Select
            id="role"
            name="role"
            value={role}
            onChange={(event) => setRole(event.target.value as UserRole)}
          >
            <option value="student">Student</option>
            <option value="staff">Department staff</option>
            <option value="admin">Administrator</option>
          </Select>
        </Field>

        <Field
          label="Account status"
          htmlFor="is_active"
          hint={
            isSelf
              ? "You cannot deactivate your own account."
              : "Inactive accounts cannot sign in or read any data."
          }
        >
          <Select
            key={`is-active-${profile.is_active}`}
            id="is_active"
            name="is_active"
            defaultValue={profile.is_active ? "true" : "false"}
          >
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </Select>
        </Field>
      </div>

      {role === "staff" && (
        <Field
          label="Department"
          htmlFor="department_id"
          required
          hint="Changing department immediately changes which tickets this person can see."
          error={state?.fieldErrors?.department_id}
        >
          <Select
            key={`department-${profile.department_id ?? "none"}`}
            id="department_id"
            name="department_id"
            defaultValue={profile.department_id ?? ""}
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

      <div className="border-t border-line pt-4">
        <SubmitButton variant="primary" pendingLabel="Saving…">
          Save account
        </SubmitButton>
      </div>
    </form>
  );
}
