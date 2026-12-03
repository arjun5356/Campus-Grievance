import { RegisterView } from "@/react/views/auth/register-view";

export const metadata = { title: "Create account" };

export default function RegisterPage() {
  const allowedDomain = process.env.ALLOWED_EMAIL_DOMAIN?.trim() || null;
  return <RegisterView allowedDomain={allowedDomain} />;
}
