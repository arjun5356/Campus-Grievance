"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { profileSchema } from "@/lib/validation/schemas";
import { fieldErrors, formString } from "@/lib/validation/form";
import { describeDbError } from "@/lib/server/errors";
import type { ActionState } from "@/lib/types";

export async function updateProfile(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { user } = await requireUser();

  const parsed = profileSchema.safeParse({
    full_name: formString(formData, "full_name"),
    roll_number: formString(formData, "roll_number"),
  });

  if (!parsed.success) {
    return {
      error: "Check the highlighted fields and try again.",
      fieldErrors: fieldErrors(parsed.error),
    };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: parsed.data.full_name,
      roll_number: parsed.data.roll_number,
    })
    .eq("id", user.id);

  if (error) return { error: describeDbError(error) };

  revalidatePath("/profile");
  revalidatePath("/dashboard");
  revalidatePath("/tickets");
  return { success: "Profile updated." };
}
