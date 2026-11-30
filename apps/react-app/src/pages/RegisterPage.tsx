import { useState } from "react";
import { Link } from "react-router-dom";
import { AuthShell } from "@/components/layout/AuthShell";
import { Alert, Button, Field, Input } from "@/components/common/ui";
import { registerStudent } from "@/services/auth";
import { usePageTitle } from "@/hooks/usePageTitle";
import { fieldErrors, registerSchema } from "@/utils/validation";

export default function RegisterPage() {
  usePageTitle("Create account");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setErrors({});

    const parsed = registerSchema.safeParse({ full_name: fullName, email, password });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }

    setPending(true);
    try {
      const result = await registerStudent({
        fullName: parsed.data.full_name,
        email: parsed.data.email,
        password: parsed.data.password,
      });
      setDone(
        result.needsConfirmation
          ? "Account created. Check your college email to confirm the address, then sign in."
          : "Account created. You can sign in now.",
      );
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not create the account. Try again.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <AuthShell
      title="Create a student account"
      description="Students can report campus issues and track their resolution."
      footer={
        <>
          Already registered?{" "}
          <Link
            to="/login"
            className="font-medium text-accent underline-offset-2 hover:underline"
          >
            Sign in
          </Link>
        </>
      }
    >
      {done ? (
        <div className="space-y-4">
          <Alert tone="success">{done}</Alert>
          <Link
            to="/login"
            className="text-[13px] font-medium text-accent underline-offset-2 hover:underline"
          >
            Return to sign in
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <Alert>{error}</Alert>}

          <Field
            label="Full name"
            htmlFor="full_name"
            required
            error={errors.full_name}
          >
            <Input
              id="full_name"
              autoComplete="name"
              placeholder="As it appears on your ID card"
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              required
            />
          </Field>

          <Field
            label="Email address"
            htmlFor="email"
            required
            hint="Use your college email address."
            error={errors.email}
          >
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@college.edu"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </Field>

          <Field
            label="Password"
            htmlFor="password"
            required
            hint="At least 8 characters."
            error={errors.password}
          >
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </Field>

          <Button
            type="submit"
            variant="primary"
            className="w-full"
            disabled={pending}
          >
            {pending ? "Creating account…" : "Create student account"}
          </Button>

          <p className="text-[11.5px] leading-4 text-muted">
            Staff and administrator accounts are created by the facilities
            office.
          </p>
        </form>
      )}
    </AuthShell>
  );
}
