import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { safeNext } from "@/lib/auth/session";
import { createClient, supabaseConfigured } from "@/lib/supabase/server";

const EMAIL_OTP_TYPES = new Set<EmailOtpType>([
  "signup",
  "invite",
  "magiclink",
  "recovery",
  "email_change",
  "email",
]);

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type");
  const next = safeNext(searchParams.get("next"));

  if (!supabaseConfigured()) {
    return NextResponse.redirect(`${origin}/setup`);
  }

  const supabase = await createClient();

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}${next}`);
    }
  } else if (
    tokenHash &&
    type &&
    EMAIL_OTP_TYPES.has(type as EmailOtpType)
  ) {
    const { error } = await supabase.auth.verifyOtp({
      type: type as EmailOtpType,
      token_hash: tokenHash,
    });
    if (!error) {
      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  const isRecovery = next.startsWith("/reset-password") || type === "recovery";
  const target = isRecovery ? "/forgot-password" : "/login";
  const message = encodeURIComponent(
    isRecovery
      ? "That password reset link is invalid or has expired. Request a new link."
      : "That confirmation link is invalid or has expired. Sign in or request a new link.",
  );
  return NextResponse.redirect(`${origin}${target}?message=${message}`);
}
