"use client";

import { useActionState } from "react";
import { updateProfile } from "@/app/(app)/profile/actions";
import { SubmitButton } from "@/components/ui/action-form";
import { Alert } from "@/components/ui/empty-state";
import { Field, Input } from "@/components/ui/field";
import type { Profile } from "@/lib/types";

export function ProfileForm({ profile }: { profile: Profile }) {
  const [state, action] = useActionState(updateProfile, null);

  return (
    <form action={action} className="space-y-4">
      {state?.error && <Alert>{state.error}</Alert>}
      {state?.success && <Alert tone="success">{state.success}</Alert>}

      <Field
        label="Full name"
        htmlFor="full_name"
        required
        error={state?.fieldErrors?.full_name}
      >
        <Input
          id="full_name"
          name="full_name"
          defaultValue={profile.full_name}
          maxLength={80}
          autoComplete="name"
          required
        />
      </Field>

      <Field
        label="Roll number"
        htmlFor="roll_number"
        hint="Used by staff to identify you when resolving a ticket."
        error={state?.fieldErrors?.roll_number}
      >
        <Input
          id="roll_number"
          name="roll_number"
          defaultValue={profile.roll_number ?? ""}
          maxLength={30}
          placeholder="e.g. 22CS1042"
        />
      </Field>

      <SubmitButton variant="primary" pendingLabel="Saving…">
        Save changes
      </SubmitButton>
    </form>
  );
}
