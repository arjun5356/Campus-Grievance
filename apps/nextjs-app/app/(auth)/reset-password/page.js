import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { ResetPasswordView } from "@/react/views/auth/reset-password-view";

export const dynamic = "force-dynamic";

export const metadata = { title: "Set new password" };

export default async function ResetPasswordPage() {
  const session = await getSession();

  if (!session.configured) redirect("/setup");
  if (session.user && (!session.profile || !session.profile.is_active)) {
    redirect("/account-disabled");
  }

  return <ResetPasswordView hasSession={Boolean(session.user)} />;
}
