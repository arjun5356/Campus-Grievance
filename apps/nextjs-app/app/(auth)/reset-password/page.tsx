import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSession } from "@/lib/auth/session";
import { AuthShell } from "@/components/layout/auth-shell";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { Alert } from "@/components/ui/empty-state";
import { buttonClass } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Set new password" };

export default async function ResetPasswordPage() {
  const session = await getSession();

  if (!session.configured) redirect("/setup");
  if (session.user && (!session.profile || !session.profile.is_active)) {
    redirect("/account-disabled");
  }

  return (
    <AuthShell
      title="Set a new password"
      description="Choose a strong password to regain access to your account."
      footer={
        <>
          Back to{" "}
          <Link
            href={session.user ? "/dashboard" : "/login"}
            className="font-medium text-accent underline-offset-2 hover:underline"
          >
            {session.user ? "dashboard" : "sign in"}
          </Link>
        </>
      }
    >
      {session.user ? (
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
