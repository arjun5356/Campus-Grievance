import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { createClient, supabaseConfigured } from "@/lib/supabase/server";
import type { Profile, UserRole } from "@/lib/types";

export interface SessionUser {
  id: string;
  email: string | null;
}

export interface SessionResult {
  configured: boolean;
  user: SessionUser | null;
  profile: Profile | null;
}

export const getSession = cache(async (): Promise<SessionResult> => {
  if (!supabaseConfigured()) {
    return { configured: false, user: null, profile: null };
  }

  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;

  if (!claims?.sub) return { configured: true, user: null, profile: null };

  const { data } = await supabase
    .from("profiles")
    .select("*, department:departments(name)")
    .eq("id", claims.sub)
    .maybeSingle();

  return {
    configured: true,
    user: {
      id: claims.sub,
      email: typeof claims.email === "string" ? claims.email : null,
    },
    profile: (data as Profile | null) ?? null,
  };
});

/** Requires a signed-in, active account. Redirects otherwise. */
export async function requireUser(): Promise<{
  user: SessionUser;
  profile: Profile;
}> {
  const session = await getSession();

  if (!session.configured) redirect("/setup");
  if (!session.user) redirect("/login");
  if (!session.profile || !session.profile.is_active) {
    redirect("/account-disabled");
  }

  return { user: session.user, profile: session.profile };
}

/** Requires one of the given roles. Returns 404 for everyone else. */
export async function requireRole(roles: UserRole[]): Promise<{
  user: SessionUser;
  profile: Profile;
}> {
  const context = await requireUser();
  if (!roles.includes(context.profile.role)) notFound();
  return context;
}

export async function requireAdmin() {
  return requireRole(["admin"]);
}

export async function requireStaffOrAdmin() {
  return requireRole(["staff", "admin"]);
}

/** Rejects external or protocol-relative redirect targets. */
export function safeNext(value: unknown): string {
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
