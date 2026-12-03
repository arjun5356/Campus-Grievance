"use client";

import { Suspense, useActionState } from "react";
import { useSearchParams } from "next/navigation";
import { requestPasswordReset } from "@/app/(auth)/actions";
import { SubmitButton } from "@/components/ui/action-form";
import { Alert } from "@/components/ui/empty-state";
import { Field, Input } from "@/components/ui/field";

function UrlNotice({ suppressed }: { suppressed: boolean }) {
  const searchParams = useSearchParams();
  const notice = searchParams.get("message");
  if (!notice || suppressed) return null;
  return <Alert tone="info">{notice}</Alert>;
}

export function ForgotPasswordForm() {
  const [state, action] = useActionState(requestPasswordReset, null);
  const preservedEmail = state?.values?.email ?? "";

  if (state?.success) {
    return (
      <div className="space-y-3">
        <Alert tone="success">{state.success}</Alert>
        <p className="text-[12px] leading-5 text-muted">
          Open the link in this browser to choose a new password.
        </p>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-4">
      <Suspense fallback={null}>
        <UrlNotice suppressed={Boolean(state?.error)} />
      </Suspense>
      {state?.error && <Alert>{state.error}</Alert>}

      <Field
        label="Email address"
        htmlFor="email"
        required
        hint="Enter the email registered with your account."
        error={state?.fieldErrors?.email}
      >
        <Input
          key={`forgot-email-${preservedEmail}`}
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          defaultValue={preservedEmail}
          placeholder="you@college.edu"
          required
        />
      </Field>

      <SubmitButton
        variant="primary"
        className="w-full"
        pendingLabel="Sending link…"
      >
        Send reset link
      </SubmitButton>
    </form>
  );
}
