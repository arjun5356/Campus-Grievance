"use client";

import { useActionState } from "react";
import { signUp } from "@/app/(auth)/actions";
import { SubmitButton } from "@/components/ui/action-form";
import { Alert } from "@/components/ui/empty-state";
import { Field, Input } from "@/components/ui/field";

export function RegisterForm() {
  const [state, action] = useActionState(signUp, null);

  if (state?.success) {
    return (
      <div className="space-y-4">
        <Alert tone="success">{state.success}</Alert>
        <a
          href="/login"
          className="text-[13px] font-medium text-accent underline-offset-2 hover:underline"
        >
          Return to sign in
        </a>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-4">
      {state?.error && <Alert>{state.error}</Alert>}

      <Field
        label="Full name"
        htmlFor="full_name"
        required
        error={state?.fieldErrors?.full_name}
      >
        <Input
          id="full_name"
          name="full_name"
          autoComplete="name"
          placeholder="As it appears on your ID card"
          required
        />
      </Field>

      <Field
        label="Email address"
        htmlFor="email"
        required
        hint="Use your college email address."
        error={state?.fieldErrors?.email}
      >
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@college.edu"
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
