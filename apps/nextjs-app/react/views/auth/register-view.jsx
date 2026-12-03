import Link from "next/link";
import { AuthShell } from "@/react/components/layout/auth-shell";
import { RegisterForm } from "@/react/components/auth/register-form";

export function RegisterView({ allowedDomain }) {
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
