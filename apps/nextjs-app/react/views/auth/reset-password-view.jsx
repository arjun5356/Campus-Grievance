import Link from "next/link";
import { AuthShell } from "@/react/components/layout/auth-shell";
import { ResetPasswordForm } from "@/react/components/auth/reset-password-form";
import { Alert } from "@/react/components/ui/empty-state";
import { buttonClass } from "@/react/components/ui/button";

export function ResetPasswordView({ hasSession }) {
  return (
    <AuthShell
      title="Set a new password"
      description="Choose a strong password to regain access to your account."
      footer={
        <>
          Back to{" "}
          <Link
            href={hasSession ? "/dashboard" : "/login"}
            className="font-medium text-accent underline-offset-2 hover:underline"
          >
            {hasSession ? "dashboard" : "sign in"}
          </Link>
        </>
      }
    >
      {hasSession ? (
        <ResetPasswordForm mode="recovery" />
      ) : (
        <div className="space-y-4">
          <Alert>
            This password reset link is invalid or has expired. Request a new
            link to continue.
          </Alert>
          <Link
            href="/forgot-password"
            className={`${buttonClass("primary", "md")} w-full`}
          >
            Request new reset link
          </Link>
        </div>
      )}
    </AuthShell>
  );
}
