import Link from "next/link";
import type { Metadata } from "next";
import { AuthShell } from "@/components/layout/auth-shell";
import { RegisterForm } from "@/components/auth/register-form";

export const metadata: Metadata = { title: "Create account" };

export default function RegisterPage() {
  const allowedDomain = process.env.ALLOWED_EMAIL_DOMAIN?.trim() || null;

  return (
    <AuthShell
      title="Create a student account"
      description="Students can report campus issues and track their resolution."
      footer={
        <>
          Already registered?{" "}
          <Link
            href="/login"
            className="font-medium text-accent underline-offset-2 hover:underline"
          >
            Sign in
          </Link>
        </>
      }
    >
      <RegisterForm allowedDomain={allowedDomain} />
    </AuthShell>
  );
}
