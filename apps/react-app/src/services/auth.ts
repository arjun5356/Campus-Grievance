import { requireSupabase, supabase } from "@/services/supabase";
import type { Profile } from "@/types";

export async function fetchProfile(userId: string): Promise<Profile | null> {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from("profiles")
    .select("*, department:departments(name)")
    .eq("id", userId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return (data as unknown as Profile | null) ?? null;
}

export async function signInWithPassword(
  email: string,
  password: string,
): Promise<{ userId: string; profile: Profile }> {
  const supabase = requireSupabase();
  const normalizedEmail = email.trim().toLowerCase();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: normalizedEmail,
    password,
  });

  if (error || !data.user) {
    if (
      error &&
      (error.code === "email_not_confirmed" ||
        /email not confirmed/i.test(error.message))
    ) {
      throw new Error(
        "Please confirm your email address before signing in. Check your inbox or ask an administrator.",
      );
    }
    if (
      error &&
      (error.status === 429 || /rate limit|too many/i.test(error.message))
    ) {
      throw new Error(
        "Too many sign-in attempts. Wait a minute and try again.",
      );
    }
    if (
      error &&
      (error.code === "user_banned" || /banned/i.test(error.message))
    ) {
      throw new Error("This account is inactive. Contact the facilities office.");
    }
    if (
      !error ||
      error.code === "invalid_credentials" ||
      /invalid login credentials/i.test(error.message)
    ) {
      throw new Error("Email or password is incorrect.");
    }
    throw new Error(error.message || "Could not sign in. Try again.");
  }

  const profile = await fetchProfile(data.user.id);
  if (!profile || !profile.is_active) {
    await supabase.auth.signOut();
    throw new Error(
      "This account is inactive or has not been set up. Contact the facilities office.",
    );
  }

  return { userId: data.user.id, profile };
}

export async function registerStudent(input: {
  fullName: string;
  email: string;
  password: string;
}): Promise<{ needsConfirmation: boolean }> {
  const supabase = requireSupabase();
  const normalizedEmail = input.email.trim().toLowerCase();
  const { data, error } = await supabase.auth.signUp({
    email: normalizedEmail,
    password: input.password,
    options: {
      data: { full_name: input.fullName.trim() },
      emailRedirectTo: `${window.location.origin}/login`,
    },
  });

  if (error) {
    if (error.status === 429 || /rate limit|too many/i.test(error.message)) {
      throw new Error(
        "Too many confirmation emails were sent recently. Wait a few minutes and try again, or ask an administrator.",
      );
    }
    if (
      error.code === "user_already_exists" ||
      /already registered|already exists/i.test(error.message)
    ) {
      throw new Error("An account with this email already exists. Try signing in.");
    }
    throw new Error(error.message);
  }

  if (
    !data.session &&
    data.user &&
    Array.isArray(data.user.identities) &&
    data.user.identities.length === 0
  ) {
    throw new Error(
      "An account with this email already exists. Try signing in instead.",
    );
  }

  return { needsConfirmation: !data.session };
}

export async function signOut(): Promise<void> {
  if (!supabase) return;
  await supabase.auth.signOut();
}
