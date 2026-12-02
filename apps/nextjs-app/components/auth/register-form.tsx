"use client";

import { useActionState } from "react";
import { signUp } from "@/app/(auth)/actions";
import { SubmitButton } from "@/components/ui/action-form";
import { Alert } from "@/components/ui/empty-state";
import { Field, Input } from "@/components/ui/field";

export function RegisterForm({
  allowedDomain,
}: {
  allowedDomain?: string | null;
}) {
  const [state, action] = useActionState(signUp, null);
  const preservedName = state?.values?.full_name ?? "";
  const preservedEmail = state?.values?.email ?? "";

  if (state?.success) {
    return (
      <div className="space-y-3">
        <Alert tone="success">{state.success}</Alert>
        <p className="text-[12px] leading-5 text-muted">
          Check your inbox and spam folder for the confirmation link before signing in.
        </p>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-3.5">
      {state?.error && <Alert>{state.error}</Alert>}

      <Field
        label="Full name"
        htmlFor="full_name"
        required
        error={state?.fieldErrors?.full_name}
      >
        <Input
          key={`register-name-${preservedName}`}
          id="full_name"
          name="full_name"
          autoComplete="name"
          defaultValue={preservedName}
          placeholder="As it appears on your ID card"
          required
        />
      </Field>

      <Field
        label="Email address"
        htmlFor="email"
        required
        hint={
          allowedDomain
            ? `Use your @${allowedDomain} email address.`
            : "Use the email address you want to sign in with."
        }
        error={state?.fieldErrors?.email}
      >
        <Input
          key={`register-email-${preservedEmail}`}
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          defaultValue={preservedEmail}
          placeholder={allowedDomain ? `you@${allowedDomain}` : "you@college.edu"}
          required
        />
      </Field>

      <Field
        label="Password"
        htmlFor="password"
        required
        hint="At least 8 characters."
        error={state?.fieldErrors?.password}
      >
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
        />
      </Field>

      <SubmitButton
        variant="primary"
        className="w-full"
        pendingLabel="Creating account…"
      >
        Create student account
      </SubmitButton>

      <p className="text-[11.5px] leading-4 text-muted">
        Staff and administrator accounts are created by the facilities office.
      </p>
    </form>
  );
}
