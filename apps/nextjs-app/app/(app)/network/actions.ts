"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { measurementSchema } from "@/lib/validation/schemas";
import { formString } from "@/lib/validation/form";
import { fieldErrors } from "@/lib/validation/form";
import { describeDbError } from "@/lib/server/errors";
import type { ActionState } from "@/lib/types";

export async function submitMeasurement(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { user } = await requireUser();

  const parsed = measurementSchema.safeParse({
    location_id: formString(formData, "location_id"),
    location_detail: formString(formData, "location_detail"),
    connection_type: formString(formData, "connection_type"),
    issue_type: formString(formData, "issue_type"),
    download_mbps: formString(formData, "download_mbps"),
    upload_mbps: formString(formData, "upload_mbps"),
    latency_ms: formString(formData, "latency_ms"),
    packet_loss_pct: formString(formData, "packet_loss_pct"),
    description: formString(formData, "description"),
  });

  if (!parsed.success) {
    return {
      error: "Check the highlighted fields and try again.",
      fieldErrors: fieldErrors(parsed.error),
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("network_measurements").insert({
    submitted_by: user.id,
    location_id: parsed.data.location_id,
    location_detail: parsed.data.location_detail,
    connection_type: parsed.data.connection_type,
    issue_type: parsed.data.issue_type,
    download_mbps: parsed.data.download_mbps,
    upload_mbps: parsed.data.upload_mbps,
    latency_ms: parsed.data.latency_ms,
    packet_loss_pct: parsed.data.packet_loss_pct,
    description: parsed.data.description,
  });

  if (error) return { error: describeDbError(error) };

  revalidatePath("/network");
  redirect("/network?submitted=1");
}
