"use client";

import { useActionState } from "react";
import Link from "next/link";
import { resendConfirmation, signIn } from "@/app/(auth)/actions";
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
  const [resendState, resendAction] = useActionState(resendConfirmation, null);
  const preservedEmail = state?.values?.email ?? "";

  return (
    <div className="space-y-4">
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
            key={`login-email-${preservedEmail}`}
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            defaultValue={preservedEmail}
            placeholder="you@college.edu"
            required
          />
        </Field>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="password"
              className="block text-[12.5px] font-medium text-ink-soft"
            >
              Password<span className="ml-0.5 text-danger">*</span>
            </label>
            <Link
              href="/forgot-password"
              className="text-[12px] font-medium text-accent underline-offset-2 hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
          {state?.fieldErrors?.password && (
            <p className="text-[11.5px] leading-4 text-danger">
              {state.fieldErrors.password}
            </p>
          )}
        </div>

        <SubmitButton
          variant="primary"
          className="w-full"
          pendingLabel="Signing in…"
        >
          Sign in
        </SubmitButton>
      </form>

      {state?.unconfirmedEmail && (
        <form
          action={resendAction}
          className="rounded-lg border border-line bg-canvas px-3.5 py-3"
        >
          <input type="hidden" name="email" value={state.unconfirmedEmail} />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[12px] text-ink-soft">
              Didn&apos;t receive the confirmation email?
            </span>
            <SubmitButton
              size="sm"
              variant="secondary"
              pendingLabel="Sending…"
            >
              Resend link
            </SubmitButton>
          </div>
          {resendState?.error && (
            <p role="alert" className="mt-2 text-[11.5px] text-danger">
              {resendState.error}
            </p>
          )}
          {resendState?.success && (
            <p role="status" className="mt-2 text-[11.5px] text-positive">
              {resendState.success}
            </p>
          )}
        </form>
      )}
    </div>
  );
}
