"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth/session";
import {
  commentSchema,
  resolutionSchema,
  ticketSchema,
} from "@/lib/validation/schemas";
import { fieldErrors, formBoolean, formString } from "@/lib/validation/form";
import { describeDbError } from "@/lib/server/errors";
import type { ActionState } from "@/lib/types";

function revalidateTicket(ticketId: string) {
  revalidatePath("/tickets");
  revalidatePath(`/tickets/${ticketId}`);
  revalidatePath("/dashboard");
  revalidatePath("/escalations");
  revalidatePath("/analytics");
}

export async function createTicket(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { user, profile } = await requireUser();

  if (profile.role === "admin") {
    return {
      error:
        "Administrator accounts triage tickets rather than report them. Use a staff or student account to submit a complaint.",
    };
  }

  const parsed = ticketSchema.safeParse({
    title: formString(formData, "title"),
    description: formString(formData, "description"),
    category_id: formString(formData, "category_id"),
    location_id: formString(formData, "location_id"),
    location_detail: formString(formData, "location_detail"),
    priority: formString(formData, "priority"),
  });

  if (!parsed.success) {
    return {
      error: "Check the highlighted fields and try again.",
      fieldErrors: fieldErrors(parsed.error),
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tickets")
    .insert({
      title: parsed.data.title,
      description: parsed.data.description,
      category_id: parsed.data.category_id,
      location_id: parsed.data.location_id,
      location_detail: parsed.data.location_detail,
      priority: parsed.data.priority,
      created_by: user.id,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { error: describeDbError(error) };
  }

  revalidatePath("/tickets");
  revalidatePath("/dashboard");
  redirect(`/tickets/${data.id}`);
}

export async function addComment(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { user, profile } = await requireUser();
  const ticketId = formString(formData, "ticket_id");
  const rawBody = formString(formData, "body");
  const isInternal = formBoolean(formData, "is_internal");

  const parsed = commentSchema.safeParse({
    body: rawBody,
    is_internal: isInternal,
  });

  if (!parsed.success) {
    return {
      error: fieldErrors(parsed.error).body ?? "Write a comment.",
      values: { body: rawBody },
    };
  }

  if (parsed.data.is_internal && profile.role === "student") {
    return {
      error: "Internal notes are limited to staff and administrators.",
      values: { body: rawBody },
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("ticket_comments").insert({
    ticket_id: ticketId,
    author_id: user.id,
    body: parsed.data.body,
    is_internal: parsed.data.is_internal,
  });

  if (error) return { error: describeDbError(error), values: { body: rawBody } };

  revalidateTicket(ticketId);
  return { success: "Comment added." };
}

export async function claimTicket(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { user, profile } = await requireUser();
  const ticketId = formString(formData, "ticket_id");

  if (profile.role !== "staff" || !profile.department_id) {
    return { error: "Only department staff can claim tickets." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tickets")
    .update({ assigned_to: user.id })
    .eq("id", ticketId)
    .eq("department_id", profile.department_id)
    .is("assigned_to", null)
    .eq("status", "open")
    .select("id");

  if (error) return { error: describeDbError(error) };
  if (!data || data.length === 0) {
    return {
      error: "This ticket has already been claimed or is no longer open.",
    };
  }

  revalidateTicket(ticketId);
  return { success: "Ticket assigned to you." };
}

export async function startWork(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { profile } = await requireUser();
  const ticketId = formString(formData, "ticket_id");

  if (profile.role === "student") {
    return { error: "Students cannot change the ticket status." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tickets")
    .update({ status: "in_progress" })
    .eq("id", ticketId)
    .select("id");

  if (error) return { error: describeDbError(error) };
  if (!data || data.length === 0) {
    return { error: "You do not have access to this ticket." };
  }

  revalidateTicket(ticketId);
  return { success: "Ticket marked as in progress." };
}

export async function resolveTicket(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { profile } = await requireUser();
  const ticketId = formString(formData, "ticket_id");

  if (profile.role === "student") {
    return { error: "Only staff can resolve tickets." };
  }

  const parsed = resolutionSchema.safeParse({
    resolution_note: formString(formData, "resolution_note"),
  });

  if (!parsed.success) {
    return {
      error: fieldErrors(parsed.error).resolution_note ?? "Describe the resolution.",
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tickets")
    .update({
      status: "resolved",
      resolution_note: parsed.data.resolution_note,
    })
    .eq("id", ticketId)
    .select("id");

  if (error) return { error: describeDbError(error) };
  if (!data || data.length === 0) {
    return { error: "You do not have access to this ticket." };
  }

  revalidateTicket(ticketId);
  return { success: "Ticket resolved. The reporter can now confirm the fix." };
}

export async function confirmResolution(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { user } = await requireUser();
  const ticketId = formString(formData, "ticket_id");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tickets")
    .update({ status: "closed" })
    .eq("id", ticketId)
    .eq("created_by", user.id)
    .eq("status", "resolved")
    .select("id");

  if (error) return { error: describeDbError(error) };
  if (!data || data.length === 0) {
    return { error: "This ticket is not awaiting your confirmation." };
  }

  revalidateTicket(ticketId);
  return { success: "Ticket closed. Thank you for confirming." };
}

export async function reopenTicket(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireUser();
  const ticketId = formString(formData, "ticket_id");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tickets")
    .update({ status: "in_progress" })
    .eq("id", ticketId)
    .eq("status", "resolved")
    .select("id");

  if (error) return { error: describeDbError(error) };
  if (!data || data.length === 0) {
    return { error: "This ticket cannot be reopened." };
  }

  revalidateTicket(ticketId);
  return { success: "Ticket reopened and returned to the department." };
}

export async function assignTicket(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { profile } = await requireUser();
  if (profile.role !== "admin") {
    return { error: "Only administrators can assign tickets." };
  }

  const ticketId = formString(formData, "ticket_id");
  const staffId = formString(formData, "staff_id") || null;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tickets")
    .update({ assigned_to: staffId })
    .eq("id", ticketId)
    .select("id");

  if (error) return { error: describeDbError(error) };
  if (!data || data.length === 0) {
    return { error: "Ticket not found." };
  }

  revalidateTicket(ticketId);
  return { success: staffId ? "Assignee updated." : "Assignee removed." };
}

export async function reassignDepartment(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { profile } = await requireUser();
  if (profile.role !== "admin") {
    return { error: "Only administrators can reassign departments." };
  }

  const ticketId = formString(formData, "ticket_id");
  const departmentId = formString(formData, "department_id");

  if (!departmentId) return { error: "Select a department." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tickets")
    .update({ department_id: departmentId, assigned_to: null })
    .eq("id", ticketId)
    .select("id");

  if (error) return { error: describeDbError(error) };
  if (!data || data.length === 0) {
    return { error: "Ticket not found." };
  }

  revalidateTicket(ticketId);
  return { success: "Department updated." };
}

export async function setPriority(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { profile } = await requireUser();
  if (profile.role === "student") {
    return { error: "Only staff and administrators can change priority." };
  }

  const ticketId = formString(formData, "ticket_id");
  const priority = formString(formData, "priority");

  if (!["low", "medium", "high", "urgent"].includes(priority)) {
    return { error: "Select a valid priority." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tickets")
    .update({ priority })
    .eq("id", ticketId)
    .select("id");

  if (error) return { error: describeDbError(error) };
  if (!data || data.length === 0) {
    return { error: "You do not have access to this ticket." };
  }

  revalidateTicket(ticketId);
  return { success: "Priority updated and the SLA deadline recalculated." };
}

export async function adminSetStatus(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { profile } = await requireUser();
  if (profile.role !== "admin") {
    return { error: "Only administrators can change status directly." };
  }

  const ticketId = formString(formData, "ticket_id");
  const status = formString(formData, "status");
  const note = formString(formData, "note").trim();

  if (!["open", "in_progress", "resolved", "closed"].includes(status)) {
    return { error: "Select a valid status." };
  }

  if (status === "resolved" && note.length < 10) {
    return { error: "A resolution note of at least 10 characters is required." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tickets")
    .update({
      status,
      ...(status === "resolved" ? { resolution_note: note } : {}),
      ...(status === "open" ? { assigned_to: null } : {}),
    })
    .eq("id", ticketId)
    .select("id");

  if (error) return { error: describeDbError(error) };
  if (!data || data.length === 0) return { error: "Ticket not found." };

  revalidateTicket(ticketId);
  return { success: "Ticket status updated." };
}
