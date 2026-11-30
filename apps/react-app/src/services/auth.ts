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
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.user) {
    throw new Error("Email or password is incorrect.");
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
  const { data, error } = await supabase.auth.signUp({
    email: input.email,
    password: input.password,
    options: {
      data: { full_name: input.fullName },
      emailRedirectTo: `${window.location.origin}/login`,
    },
  });

  if (error) throw new Error(error.message);
  return { needsConfirmation: !data.session };
}

export async function signOut(): Promise<void> {
  if (!supabase) return;
  await supabase.auth.signOut();
}
