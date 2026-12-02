"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { departmentSchema, categorySchema } from "@/lib/validation/schemas";
import { fieldErrors, formBoolean, formString } from "@/lib/validation/form";
import { describeDbError } from "@/lib/server/errors";
import type { ActionState } from "@/lib/types";

export async function saveDepartment(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireAdmin();

  const id = formString(formData, "id");
  const parsed = departmentSchema.safeParse({
    ...(id ? { id } : {}),
    code: formString(formData, "code").toUpperCase(),
    name: formString(formData, "name"),
    description: formString(formData, "description"),
    is_active: formBoolean(formData, "is_active"),
  });

  if (!parsed.success) {
    return {
      error: "Check the highlighted fields and try again.",
      fieldErrors: fieldErrors(parsed.error),
    };
  }

  const supabase = await createClient();
  const values = {
    code: parsed.data.code.toUpperCase(),
    name: parsed.data.name,
    description: parsed.data.description,
    is_active: parsed.data.is_active,
  };

  if (parsed.data.id) {
    const { error } = await supabase
      .from("departments")
      .update(values)
      .eq("id", parsed.data.id);
    if (error) return { error: describeDbError(error) };
  } else {
    const { data: maxRow } = await supabase
      .from("departments")
      .select("sort_order")
      .order("sort_order", { ascending: false })
      .limit(1)
      .maybeSingle();

    const { error } = await supabase.from("departments").insert({
      ...values,
      sort_order: (maxRow?.sort_order ?? 0) + 10,
    });
    if (error) return { error: describeDbError(error) };
  }

  revalidatePath("/admin/departments");
  revalidatePath("/tickets/new");
  revalidatePath("/tickets");
  if (parsed.data.id) revalidatePath(`/admin/departments/${parsed.data.id}`);
  return { success: parsed.data.id ? "Department updated." : "Department created." };
}

export async function saveCategoryRouting(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireAdmin();

  const parsed = categorySchema.safeParse({
    id: formString(formData, "id"),
    default_department_id: formString(formData, "default_department_id"),
    is_active: formBoolean(formData, "is_active"),
  });

  if (!parsed.success) {
    return { error: "Check the category fields and try again." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("categories")
    .update({
      default_department_id: parsed.data.default_department_id,
      is_active: parsed.data.is_active,
    })
    .eq("id", parsed.data.id);

  if (error) return { error: describeDbError(error) };

  revalidatePath("/admin/departments");
  if (parsed.data.default_department_id) {
    revalidatePath(`/admin/departments/${parsed.data.default_department_id}`);
  }
  revalidatePath("/tickets/new");
  return { success: "Category routing updated." };
}
