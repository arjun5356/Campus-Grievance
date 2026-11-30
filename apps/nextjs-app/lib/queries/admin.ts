import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Profile } from "@/lib/types";

export interface AdminUserRow extends Profile {
  department: { name: string } | null;
  email: string | null;
}

export interface AdminUserList {
  users: AdminUserRow[];
  emailAvailable: boolean;
}

export async function listProfiles(): Promise<AdminUserList> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("*, department:departments(name)")
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);

  const admin = createAdminClient();
  const emailById = new Map<string, string>();
  let emailAvailable = false;

  if (admin) {
    // Supabase returns auth users in pages. Ask for the largest supported page
    // and keep reading only while a full page comes back.
    const perPage = 1000;
    let page = 1;
    while (page <= 10) {
      const { data: authData } = await admin.auth.admin.listUsers({
        page,
        perPage,
      });
      const batch = authData?.users ?? [];
      if (batch.length === 0) break;
      emailAvailable = true;
      for (const user of batch) {
        if (user.email) emailById.set(user.id, user.email);
      }
      if (batch.length < perPage) break;
      page += 1;
    }
  }

  return {
    users: (data ?? []).map((row) => ({
      ...(row as unknown as AdminUserRow),
      email: emailById.get((row as Profile).id) ?? null,
    })),
    emailAvailable,
  };
}

export async function getProfileById(id: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("*, department:departments(name)")
    .eq("id", id)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) return null;

  const admin = createAdminClient();
  let email: string | null = null;
  if (admin) {
    try {
      const { data: authUser } = await admin.auth.admin.getUserById(id);
      email = authUser?.user?.email ?? null;
    } catch {
      email = null;
    }
  }

  return { ...(data as unknown as AdminUserRow), email };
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
