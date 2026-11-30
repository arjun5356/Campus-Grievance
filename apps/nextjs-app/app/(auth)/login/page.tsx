import Link from "next/link";
import type { Metadata } from "next";
import { AuthShell } from "@/components/layout/auth-shell";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; message?: string }>;
}) {
  const params = await searchParams;

  return (
    <AuthShell
      title="Sign in"
      description="Use your campus account to report issues and follow their progress."
      footer={
        <>
          New student?{" "}
          <Link
            href="/register"
            className="font-medium text-accent underline-offset-2 hover:underline"
          >
            Create an account
          </Link>
        </>
      }
    >
      <LoginForm next={params.next} notice={params.message} />
    </AuthShell>
  );
}
