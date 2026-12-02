"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  adminUserSchema,
  adminUserUpdateSchema,
} from "@/lib/validation/schemas";
import { fieldErrors, formString } from "@/lib/validation/form";
import { describeDbError } from "@/lib/server/errors";
import type { ActionState } from "@/lib/types";

export async function createManagedUser(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireAdmin();

  const rawFullName = formString(formData, "full_name");
  const rawEmail = formString(formData, "email");
  const rawRole = formString(formData, "role");
  const rawDepartmentId = formString(formData, "department_id");
  const savedValues = {
    full_name: rawFullName,
    email: rawEmail,
    role: rawRole || "staff",
    department_id: rawDepartmentId,
  };

  const parsed = adminUserSchema.safeParse({
    full_name: rawFullName,
    email: rawEmail,
    password: formString(formData, "password"),
    role: rawRole,
    department_id: rawDepartmentId,
  });

  if (!parsed.success) {
    return {
      error: "Check the highlighted fields and try again.",
      fieldErrors: fieldErrors(parsed.error),
      values: savedValues,
    };
  }

  if (parsed.data.role === "staff" && !parsed.data.department_id) {
    return {
      error: "Select a department for staff accounts.",
      fieldErrors: { department_id: "A department is required for staff." },
      values: savedValues,
    };
  }

  const admin = createAdminClient();
  if (!admin) {
    return {
      error:
        "Account creation needs SUPABASE_SERVICE_ROLE_KEY on the server. Set it in .env.local and restart.",
      values: savedValues,
    };
  }

  const normalizedEmail = parsed.data.email.trim().toLowerCase();
  const { data: created, error: authError } = await admin.auth.admin.createUser({
    email: normalizedEmail,
    password: parsed.data.password,
    email_confirm: true,
    user_metadata: { full_name: parsed.data.full_name },
  });

  if (authError || !created.user) {
    const duplicate =
      authError?.code === "email_exists" ||
      /already been registered|already exists/i.test(authError?.message ?? "");
    return {
      error: duplicate
        ? "An account with this email address already exists."
        : (authError?.message ??
          "The auth account could not be created. Check the email address."),
      values: savedValues,
    };
  }

  const supabase = await createClient();
  const { error: profileError } = await supabase.rpc("admin_update_user", {
    p_profile_id: created.user.id,
    p_role: parsed.data.role,
    p_department_id:
      parsed.data.role === "staff" ? parsed.data.department_id : null,
    p_is_active: true,
  });

  if (profileError) {
    try {
      await admin.auth.admin.deleteUser(created.user.id);
    } catch {
      // The orphaned auth user stays inactive until an administrator cleans up.
    }
    return { error: describeDbError(profileError), values: savedValues };
  }

  revalidatePath("/admin/users");
  redirect(`/admin/users/${created.user.id}`);
}

export async function confirmManagedUserEmail(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireAdmin();

  const profileId = formString(formData, "profile_id");
  if (!profileId) return { error: "User identifier is missing." };

  const admin = createAdminClient();
  if (!admin) {
    return {
      error: "Confirming email requires SUPABASE_SERVICE_ROLE_KEY on the server.",
    };
  }

  const { error } = await admin.auth.admin.updateUserById(profileId, {
    email_confirm: true,
  });

  if (error) return { error: error.message };

  revalidatePath("/admin/users");
  revalidatePath(`/admin/users/${profileId}`);
  return { success: "Email confirmed. The account can sign in now." };
}

export async function updateManagedUser(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { user } = await requireAdmin();

  const parsed = adminUserUpdateSchema.safeParse({
    profile_id: formString(formData, "profile_id"),
    role: formString(formData, "role"),
    department_id: formString(formData, "department_id"),
    is_active: formString(formData, "is_active") === "true",
  });

  if (!parsed.success) {
    return {
      error: "Check the highlighted fields and try again.",
      fieldErrors: fieldErrors(parsed.error),
    };
  }

  if (parsed.data.role === "staff" && !parsed.data.department_id) {
    return {
      error: "Staff accounts must belong to a department.",
      fieldErrors: { department_id: "Select a department." },
    };
  }

  if (
    parsed.data.profile_id === user.id &&
    (!parsed.data.is_active || parsed.data.role !== "admin")
  ) {
    return {
      error: "You cannot deactivate or demote your own administrator account.",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_update_user", {
    p_profile_id: parsed.data.profile_id,
    p_role: parsed.data.role,
    p_department_id:
      parsed.data.role === "staff" ? parsed.data.department_id : null,
    p_is_active: parsed.data.is_active,
  });

  if (error) return { error: describeDbError(error) };

  // Deactivation is enforced by RLS regardless of auth state, but banning the
  // auth account also stops a new session from being created.
  const admin = createAdminClient();
  if (admin) {
    try {
      await admin.auth.admin.updateUserById(parsed.data.profile_id, {
        ban_duration: parsed.data.is_active ? "none" : "876000h",
      });
    } catch {
      // The profile change already blocks data access through RLS.
    }
  }

  revalidatePath("/admin/users");
  revalidatePath(`/admin/users/${parsed.data.profile_id}`);
  return { success: "Account updated." };
}
