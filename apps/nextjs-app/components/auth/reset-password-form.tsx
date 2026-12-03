"use client";

import { useActionState } from "react";
import { updatePassword } from "@/app/(auth)/actions";
import { SubmitButton } from "@/components/ui/action-form";
import { Alert } from "@/components/ui/empty-state";
import { Field, Input } from "@/components/ui/field";

export function ResetPasswordForm({
  mode = "recovery",
}: {
  mode?: "recovery" | "profile";
}) {
  const [state, action] = useActionState(updatePassword, null);
  const isProfile = mode === "profile";

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="mode" value={mode} />
      {state?.error && <Alert>{state.error}</Alert>}
      {state?.success && <Alert tone="success">{state.success}</Alert>}

      <Field
        label="New password"
        htmlFor={isProfile ? "profile_new_password" : "password"}
        required
        hint="At least 8 characters."
        error={state?.fieldErrors?.password}
      >
        <Input
          key={`new-pw-${state?.success ?? ""}`}
          id={isProfile ? "profile_new_password" : "password"}
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
        />
      </Field>

      <Field
        label="Confirm new password"
        htmlFor={isProfile ? "profile_confirm_password" : "confirm_password"}
        required
        error={state?.fieldErrors?.confirm_password}
      >
        <Input
          key={`confirm-pw-${state?.success ?? ""}`}
          id={isProfile ? "profile_confirm_password" : "confirm_password"}
          name="confirm_password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
        />
      </Field>

      <SubmitButton
        variant="primary"
        className={isProfile ? undefined : "w-full"}
        pendingLabel="Updating password…"
      >
        Update password
      </SubmitButton>
    </form>
  );
}
