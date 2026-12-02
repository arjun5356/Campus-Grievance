import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Profile } from "@/lib/types";

export interface AdminUserRow extends Profile {
  department: { name: string } | null;
  email: string | null;
  emailConfirmed: boolean | null;
}

export interface AdminUserList {
  users: AdminUserRow[];
  emailAvailable: boolean;
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function listProfiles(): Promise<AdminUserList> {
  const supabase = await createClient();
  const admin = createAdminClient();
  const perPage = 1000;

  const [profilesRes, firstAuthPage] = await Promise.all([
    supabase
      .from("profiles")
      .select("*, department:departments(name)")
      .order("created_at", { ascending: false }),
    admin
      ? admin.auth.admin.listUsers({ page: 1, perPage })
      : Promise.resolve(null),
  ]);

  if (profilesRes.error) throw new Error(profilesRes.error.message);

  const emailById = new Map<string, string>();
  const confirmedById = new Map<string, boolean>();
  let emailAvailable = false;

  if (admin && firstAuthPage) {
    let batch = firstAuthPage.data?.users ?? [];
    let page = 1;
    while (batch.length > 0) {
      emailAvailable = true;
      for (const user of batch) {
        if (user.email) emailById.set(user.id, user.email);
        confirmedById.set(user.id, Boolean(user.email_confirmed_at));
      }
      if (batch.length < perPage || page >= 10) break;
      page += 1;
      const { data: nextAuthData } = await admin.auth.admin.listUsers({
        page,
        perPage,
      });
      batch = nextAuthData?.users ?? [];
    }
  }

  return {
    users: (profilesRes.data ?? []).map((row) => {
      const id = (row as Profile).id;
      return {
        ...(row as unknown as AdminUserRow),
        email: emailById.get(id) ?? null,
        emailConfirmed: confirmedById.has(id) ? confirmedById.get(id)! : null,
      };
    }),
    emailAvailable,
  };
}

export async function getProfileById(id: string) {
  if (!UUID_RE.test(id)) return null;

  const supabase = await createClient();
  const admin = createAdminClient();

  const [profileRes, authRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("*, department:departments(name)")
      .eq("id", id)
      .maybeSingle(),
    admin
      ? admin.auth.admin.getUserById(id).catch(() => null)
      : Promise.resolve(null),
  ]);

  if (profileRes.error) throw new Error(profileRes.error.message);
  if (!profileRes.data) return null;

  const authUser = authRes?.data?.user ?? null;
  const email = authUser?.email ?? null;
  const emailConfirmed = authUser ? Boolean(authUser.email_confirmed_at) : null;

  return {
    ...(profileRes.data as unknown as AdminUserRow),
    email,
    emailConfirmed,
  };
}

export async function listDepartmentsWithCounts() {
  const supabase = await createClient();
  const [departments, staff] = await Promise.all([
    supabase
      .from("departments")
      .select("id, code, name, description, is_active, sort_order")
      .order("sort_order"),
    supabase
      .from("profiles")
      .select("department_id, role")
      .eq("role", "staff")
      .eq("is_active", true),
  ]);

  if (departments.error) throw new Error(departments.error.message);

  const counts = new Map<string, number>();
  for (const row of staff.data ?? []) {
    if (row.department_id) {
      counts.set(row.department_id, (counts.get(row.department_id) ?? 0) + 1);
    }
  }

  return (departments.data ?? []).map((department) => ({
    ...department,
    staff_count: counts.get(department.id) ?? 0,
  }));
}

export async function listSlaPolicies() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("sla_policies")
    .select("id, category_id, priority, resolution_hours");

  if (error) throw new Error(error.message);
  return (data ?? []) as Array<{
    id: string;
    category_id: string;
    priority: "low" | "medium" | "high" | "urgent";
    resolution_hours: number;
  }>;
}

export async function listCategoriesForAdmin() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("categories")
    .select("id, slug, name, default_department_id, is_active, sort_order, department:departments(name)")
    .order("sort_order");

  if (error) throw new Error(error.message);
  return data ?? [];
}
