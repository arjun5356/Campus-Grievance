import Link from "next/link";
import { AuthShell } from "@/react/components/layout/auth-shell";
import { ForgotPasswordForm } from "@/react/components/auth/forgot-password-form";

export function ForgotPasswordView() {
  return (
    <AuthShell
      title="Forgot password"
      description="Enter your email address and we will send you a link to set a new password."
      footer={
        <>
          Remembered your password?{" "}
          <Link
            href="/login"
            className="font-medium text-accent underline-offset-2 hover:underline"
          >
            Back to sign in
          </Link>
        </>
      }
    >
      <ForgotPasswordForm />
    </AuthShell>
  );
}
