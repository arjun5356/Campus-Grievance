import { requireSupabase } from "@/services/supabase";
import { describeDbError } from "@/services/errors";
import { TICKET_PRIORITIES } from "@/utils/constants";
import type {
  AdminUserRow,
  Category,
  DepartmentWithCount,
  SlaPolicy,
} from "@/types";
import type { DepartmentInput } from "@/utils/validation";

export async function listProfiles(): Promise<AdminUserRow[]> {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from("profiles")
    .select("*, department:departments(name)")
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as AdminUserRow[];
}

export async function getProfileById(
  id: string,
): Promise<AdminUserRow | null> {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from("profiles")
    .select("*, department:departments(name)")
    .eq("id", id)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return (data as unknown as AdminUserRow | null) ?? null;
}

export async function listDepartmentsWithCounts(): Promise<
  DepartmentWithCount[]
> {
  const supabase = requireSupabase();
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
  if (staff.error) throw new Error(staff.error.message);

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

export async function listSlaPolicies(): Promise<SlaPolicy[]> {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from("sla_policies")
    .select("id, category_id, priority, resolution_hours");

  if (error) throw new Error(error.message);
  return (data ?? []) as SlaPolicy[];
}

export async function listCategoriesForAdmin(): Promise<Category[]> {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from("categories")
    .select(
      "id, slug, name, default_department_id, is_active, sort_order, department:departments(name)",
    )
    .order("sort_order");

  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as Category[];
}

export async function saveDepartment(input: DepartmentInput): Promise<void> {
  const supabase = requireSupabase();
  const values = {
    code: input.code.toUpperCase(),
    name: input.name,
    description: input.description,
    is_active: input.is_active,
  };

  if (input.id) {
    const { error } = await supabase
      .from("departments")
      .update(values)
      .eq("id", input.id);
    if (error) throw new Error(describeDbError(error));
    return;
  }

  const { data: maxRow, error: maxError } = await supabase
    .from("departments")
    .select("sort_order")
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (maxError) throw new Error(describeDbError(maxError));

  const { error } = await supabase.from("departments").insert({
    ...values,
    sort_order: (maxRow?.sort_order ?? 0) + 10,
  });
  if (error) throw new Error(describeDbError(error));
}

export async function saveCategoryRouting(input: {
  id: string;
  default_department_id: string | null;
  is_active: boolean;
}): Promise<void> {
  const supabase = requireSupabase();
  const { error } = await supabase
    .from("categories")
    .update({
      default_department_id: input.default_department_id,
      is_active: input.is_active,
    })
    .eq("id", input.id);

  if (error) throw new Error(describeDbError(error));
}

export async function updateManagedUser(input: {
  profileId: string;
  role: "student" | "staff" | "admin";
  departmentId: string | null;
  isActive: boolean;
}): Promise<void> {
  const supabase = requireSupabase();
  const { error } = await supabase.rpc("admin_update_user", {
    p_profile_id: input.profileId,
    p_role: input.role,
    p_department_id: input.role === "staff" ? input.departmentId : null,
    p_is_active: input.isActive,
  });

  if (error) throw new Error(describeDbError(error));
}

/**
 * The database grants `update (resolution_hours)` on sla_policies. Each row is
 * updated in one statement, so the four writes run concurrently. A single
 * category row group is small; if partial failure ever matters, move this to a
 * SECURITY DEFINER RPC with a single transaction.
 */
export async function saveCategorySla(
  categoryId: string,
  hours: Record<string, number>,
): Promise<void> {
  const supabase = requireSupabase();
  const results = await Promise.all(
    TICKET_PRIORITIES.map((priority) =>
      supabase
        .from("sla_policies")
        .update({ resolution_hours: hours[priority] })
        .eq("category_id", categoryId)
        .eq("priority", priority),
    ),
  );

  const failed = results.find((result) => result.error);
  if (failed?.error) throw new Error(describeDbError(failed.error));
}
