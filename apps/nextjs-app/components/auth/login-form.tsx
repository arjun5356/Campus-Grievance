"use client";

import { useActionState } from "react";
import { signIn } from "@/app/(auth)/actions";
import { SubmitButton } from "@/components/ui/action-form";
import { Alert } from "@/components/ui/empty-state";
import { Field, Input } from "@/components/ui/field";

export function LoginForm({
  next,
  notice,
}: {
  next?: string;
  notice?: string;
}) {
  const [state, action] = useActionState(signIn, null);

  return (
    <form action={action} className="space-y-4">
      {next && <input type="hidden" name="next" value={next} />}
      {notice && <Alert tone="info">{notice}</Alert>}
      {state?.error && <Alert>{state.error}</Alert>}

      <Field
        label="Email address"
        htmlFor="email"
        required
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
        error={state?.fieldErrors?.password}
      >
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
      </Field>

      <SubmitButton
        variant="primary"
        className="w-full"
        pendingLabel="Signing in…"
      >
        Sign in
      </SubmitButton>
    </form>
  );
}
