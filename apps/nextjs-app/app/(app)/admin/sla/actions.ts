"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { formString } from "@/lib/validation/form";
import { describeDbError } from "@/lib/server/errors";
import { TICKET_PRIORITIES } from "@/lib/constants";
import type { ActionState } from "@/lib/types";

export async function saveCategorySla(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireAdmin();

  const categoryId = formString(formData, "category_id");
  if (!categoryId) return { error: "Category is missing." };

  const hours: Record<string, number> = {};
  for (const priority of TICKET_PRIORITIES) {
    const value = Number(formString(formData, priority));
    if (!Number.isFinite(value) || value < 1 || value > 720) {
      return {
        error: `Enter a resolution window between 1 and 720 hours for ${priority} priority.`,
      };
    }
    hours[priority] = Math.round(value);
  }

  const supabase = await createClient();
  // Each priority is a separate row; one statement per row can run in parallel.
  // A partial failure is still reported, and the form can be resubmitted.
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
  if (failed?.error) return { error: describeDbError(failed.error) };

  revalidatePath("/admin/sla");
  return {
    success:
      "SLA windows saved. Existing tickets keep the deadline they were created with.",
  };
}
