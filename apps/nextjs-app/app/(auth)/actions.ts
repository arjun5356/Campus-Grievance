"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient, supabaseConfigured } from "@/lib/supabase/server";
import { loginSchema, registerSchema } from "@/lib/validation/schemas";
import { fieldErrors, formString } from "@/lib/validation/form";
import type { ActionState } from "@/lib/types";

function safeNext(value: FormDataEntryValue | null): string {
  const next = typeof value === "string" ? value : "";
  if (
    !next.startsWith("/") ||
    next.startsWith("//") ||
    next.includes("\\")
  ) {
    return "/dashboard";
  }
  return next;
}

export async function signIn(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!supabaseConfigured()) {
    return { error: "Supabase is not configured. Complete the setup steps first." };
  }

  const parsed = loginSchema.safeParse({
    email: formString(formData, "email"),
    password: formString(formData, "password"),
  });

  if (!parsed.success) {
    return {
      error: "Check the highlighted fields and try again.",
      fieldErrors: fieldErrors(parsed.error),
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);

  if (error || !data.user) {
    return { error: "Email or password is incorrect." };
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
    };
  }

  redirect(safeNext(formData.get("next")));
}

export async function signUp(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!supabaseConfigured()) {
    return { error: "Supabase is not configured. Complete the setup steps first." };
  }

  const parsed = registerSchema.safeParse({
    full_name: formString(formData, "full_name"),
    email: formString(formData, "email"),
    password: formString(formData, "password"),
  });

  if (!parsed.success) {
    return {
      error: "Check the highlighted fields and try again.",
      fieldErrors: fieldErrors(parsed.error),
    };
  }

  const allowedDomain = process.env.ALLOWED_EMAIL_DOMAIN?.trim();
  if (allowedDomain) {
    const domain = parsed.data.email.split("@")[1]?.toLowerCase();
    if (domain !== allowedDomain.toLowerCase()) {
      return {
        error: `Registration is limited to @${allowedDomain} email addresses.`,
      };
    }
  }

  const origin = (await headers()).get("origin");

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { full_name: parsed.data.full_name },
      ...(origin ? { emailRedirectTo: `${origin}/auth/callback` } : {}),
    },
  });

  if (error) {
    return { error: error.message };
  }

  if (!data.session) {
    return {
      success:
        "Account created. Confirm your email address, then sign in to continue.",
    };
  }

  redirect("/dashboard");
}

export async function signOut(): Promise<void> {
  if (supabaseConfigured()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  redirect("/login");
}
