import Link from "next/link";
import { AuthShell } from "@/react/components/layout/auth-shell";
import { LoginForm } from "@/react/components/auth/login-form";

export function LoginView({ next, notice }) {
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
      <LoginForm next={next} notice={notice} />
    </AuthShell>
  );
}
