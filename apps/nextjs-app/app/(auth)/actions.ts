"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { safeNext } from "@/lib/auth/session";
import { createClient, supabaseConfigured } from "@/lib/supabase/server";
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from "@/lib/validation/schemas";
import { fieldErrors, formString } from "@/lib/validation/form";
import type { ActionState } from "@/lib/types";

async function getRequestOrigin(): Promise<string | null> {
  const headerStore = await headers();
  const origin = headerStore.get("origin");
  if (origin) return origin;
  const host = headerStore.get("x-forwarded-host") ?? headerStore.get("host");
  if (!host) return null;
  const proto = headerStore.get("x-forwarded-proto") ?? "https";
  return `${proto}://${host}`;
}

function isRateLimitError(error: { status?: number; code?: string; message?: string }) {
  return (
    error.status === 429 ||
    error.code === "over_email_send_rate_limit" ||
    error.code === "over_request_rate_limit" ||
    /rate limit|too many/i.test(error.message ?? "")
  );
}

export async function signIn(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!supabaseConfigured()) {
    return { error: "Supabase is not configured. Complete the setup steps first." };
  }

  const rawEmail = formString(formData, "email");
  const parsed = loginSchema.safeParse({
    email: rawEmail,
    password: formString(formData, "password"),
  });

  if (!parsed.success) {
    return {
      error: "Check the highlighted fields and try again.",
      fieldErrors: fieldErrors(parsed.error),
      values: { email: rawEmail },
    };
  }

  const email = parsed.data.email.trim().toLowerCase();
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password: parsed.data.password,
  });

  if (error || !data.user) {
    if (
      error &&
      (error.code === "email_not_confirmed" ||
        /email not confirmed/i.test(error.message))
    ) {
      return {
        error:
          "Please confirm your email address before signing in. Check your inbox (and spam folder) or resend the link below.",
        unconfirmedEmail: email,
        values: { email },
      };
    }

    if (error && isRateLimitError(error)) {
      return {
        error: "Too many sign-in attempts. Wait a minute and try again.",
        values: { email },
      };
    }

    if (
      error &&
      (error.code === "user_banned" || /banned/i.test(error.message))
    ) {
      return {
        error: "This account is inactive. Contact the facilities office.",
        values: { email },
      };
    }

    if (
      !error ||
      error.code === "invalid_credentials" ||
      /invalid login credentials/i.test(error.message)
    ) {
      return {
        error: "Email or password is incorrect.",
        values: { email },
      };
    }

    return {
      error: error.message || "Could not sign in right now. Please try again.",
      values: { email },
    };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_active")
    .eq("id", data.user.id)
    .maybeSingle();

  if (!profile || !profile.is_active) {
    await supabase.auth.signOut();
    return {
      error:
        "This account is inactive or has not been set up. Contact the facilities office.",
      values: { email },
    };
  }

  revalidatePath("/", "layout");
  redirect(safeNext(formData.get("next")));
}

export async function resendConfirmation(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!supabaseConfigured()) {
    return { error: "Supabase is not configured. Complete the setup steps first." };
  }

  const rawEmail = formString(formData, "email");
  const parsedEmail = loginSchema.shape.email.safeParse(rawEmail);
  if (!parsedEmail.success) {
    return { error: "Enter a valid email address first." };
  }

  const email = parsedEmail.data.trim().toLowerCase();
  const origin = await getRequestOrigin();
  const supabase = await createClient();

  const { error } = await supabase.auth.resend({
    type: "signup",
    email,
    options: origin ? { emailRedirectTo: `${origin}/auth/callback` } : undefined,
  });

  if (error) {
    if (isRateLimitError(error)) {
      return {
        error:
          "Confirmation email limit reached. Wait a few minutes before requesting another link, or ask an administrator to confirm your account.",
      };
    }
    return { error: error.message };
  }

  return {
    success:
      "Confirmation link sent. Check your inbox and spam folder, then sign in.",
  };
}

export async function signUp(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!supabaseConfigured()) {
    return { error: "Supabase is not configured. Complete the setup steps first." };
  }

  const rawName = formString(formData, "full_name");
  const rawEmail = formString(formData, "email");

  const parsed = registerSchema.safeParse({
    full_name: rawName,
    email: rawEmail,
    password: formString(formData, "password"),
  });

  if (!parsed.success) {
    return {
      error: "Check the highlighted fields and try again.",
      fieldErrors: fieldErrors(parsed.error),
      values: { full_name: rawName, email: rawEmail },
    };
  }

  const email = parsed.data.email.trim().toLowerCase();
  const fullName = parsed.data.full_name;
  const savedValues = { full_name: fullName, email };

  const allowedDomain = process.env.ALLOWED_EMAIL_DOMAIN?.trim();
  if (allowedDomain) {
    const domain = email.split("@")[1]?.toLowerCase();
    if (domain !== allowedDomain.toLowerCase()) {
      return {
        error: `Registration is limited to @${allowedDomain} email addresses.`,
        values: savedValues,
      };
    }
  }

  const origin = await getRequestOrigin();

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password: parsed.data.password,
    options: {
      data: { full_name: fullName },
      ...(origin ? { emailRedirectTo: `${origin}/auth/callback` } : {}),
    },
  });

  if (error) {
    if (isRateLimitError(error)) {
      return {
        error:
          "Too many confirmation emails were sent recently. Wait a few minutes and try again, or ask an administrator to create your account.",
        values: savedValues,
      };
    }
    if (
      error.code === "user_already_exists" ||
      /already registered|already exists/i.test(error.message)
    ) {
      return {
        error: "An account with this email already exists. Try signing in instead.",
        values: savedValues,
      };
    }
    return { error: error.message, values: savedValues };
  }

  if (
    !data.session &&
    data.user &&
    Array.isArray(data.user.identities) &&
    data.user.identities.length === 0
  ) {
    return {
      error:
        "An account with this email already exists. Try signing in or check your inbox for an earlier confirmation link.",
      values: savedValues,
    };
  }

  if (!data.session) {
    return {
      success:
        "Account created. Confirm your email address, then sign in to continue.",
    };
  }

  revalidatePath("/", "layout");
  redirect("/dashboard");
}

export async function requestPasswordReset(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!supabaseConfigured()) {
    return { error: "Supabase is not configured. Complete the setup steps first." };
  }

  const rawEmail = formString(formData, "email");
  const parsed = forgotPasswordSchema.safeParse({ email: rawEmail });

  if (!parsed.success) {
    return {
      error: "Check the highlighted field and try again.",
      fieldErrors: fieldErrors(parsed.error),
      values: { email: rawEmail },
    };
  }

  const email = parsed.data.email.trim().toLowerCase();
  const origin = await getRequestOrigin();
  const supabase = await createClient();

  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: origin ? `${origin}/auth/callback?next=/reset-password` : undefined,
  });

  if (error) {
    if (isRateLimitError(error)) {
      return {
        error:
          "Too many reset emails were sent recently. Wait a few minutes and try again, or ask an administrator for help.",
        values: { email },
      };
    }
    return {
      error: error.message || "Could not send a reset link right now. Please try again.",
      values: { email },
    };
  }

  return {
    success:
      "If an account exists for that email, a password reset link has been sent. Check your inbox and spam folder.",
  };
}

export async function updatePassword(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!supabaseConfigured()) {
    return { error: "Supabase is not configured. Complete the setup steps first." };
  }

  const parsed = resetPasswordSchema.safeParse({
    password: formString(formData, "password"),
    confirm_password: formString(formData, "confirm_password"),
  });

  if (!parsed.success) {
    return {
      error: "Check the highlighted fields and try again.",
      fieldErrors: fieldErrors(parsed.error),
    };
  }

  const mode = formString(formData, "mode");
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;

  if (!userId) {
    return {
      error:
        mode === "profile"
          ? "Your session has expired. Sign in again to update your password."
          : "This password reset link is invalid or has expired. Request a new one.",
    };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("is_active")
    .eq("id", userId)
    .maybeSingle();

  if (!profile || !profile.is_active) {
    await supabase.auth.signOut();
    return {
      error: "This account is inactive. Contact the facilities office.",
    };
  }

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });

  if (error) {
    if (error.code === "same_password" || /different from the old password/i.test(error.message)) {
      return { error: "Choose a new password different from your current one." };
    }
    if (isRateLimitError(error)) {
      return { error: "Too many attempts. Wait a minute and try again." };
    }
    return { error: error.message || "Could not update your password." };
  }

  if (mode === "profile") {
    return { success: "Password updated." };
  }

  revalidatePath("/", "layout");
  redirect("/dashboard");
}

export async function signOut(): Promise<void> {
  if (supabaseConfigured()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  revalidatePath("/", "layout");
  redirect("/login");
}
