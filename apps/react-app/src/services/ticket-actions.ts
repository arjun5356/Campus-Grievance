import { requireSupabase } from "@/services/supabase";
import { describeDbError } from "@/services/errors";
import type { TicketInput } from "@/utils/validation";
import type { TicketPriority } from "@/types";

export async function createTicket(
  input: TicketInput,
  userId: string,
): Promise<string> {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from("tickets")
    .insert({
      title: input.title,
      description: input.description,
      category_id: input.category_id,
      location_id: input.location_id,
      location_detail: input.location_detail,
      priority: input.priority,
      created_by: userId,
    })
    .select("id")
    .single();

  if (error || !data) throw new Error(describeDbError(error));
  return data.id as string;
}

export async function addComment(input: {
  ticketId: string;
  userId: string;
  body: string;
  isInternal: boolean;
}): Promise<void> {
  const supabase = requireSupabase();
  const { error } = await supabase.from("ticket_comments").insert({
    ticket_id: input.ticketId,
    author_id: input.userId,
    body: input.body,
    is_internal: input.isInternal,
  });

  if (error) throw new Error(describeDbError(error));
}

export async function claimTicket(input: {
  ticketId: string;
  userId: string;
  departmentId: string;
}): Promise<void> {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from("tickets")
    .update({ assigned_to: input.userId })
    .eq("id", input.ticketId)
    .eq("department_id", input.departmentId)
    .is("assigned_to", null)
    .eq("status", "open")
    .select("id");

  if (error) throw new Error(describeDbError(error));
  if (!data || data.length === 0) {
    throw new Error("This ticket has already been claimed or is no longer open.");
  }
}

export async function startWork(ticketId: string): Promise<void> {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from("tickets")
    .update({ status: "in_progress" })
    .eq("id", ticketId)
    .select("id");

  if (error) throw new Error(describeDbError(error));
  if (!data || data.length === 0) {
    throw new Error("You do not have access to this ticket.");
  }
}

export async function resolveTicket(
  ticketId: string,
  resolutionNote: string,
): Promise<void> {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from("tickets")
    .update({ status: "resolved", resolution_note: resolutionNote })
    .eq("id", ticketId)
    .select("id");

  if (error) throw new Error(describeDbError(error));
  if (!data || data.length === 0) {
    throw new Error("You do not have access to this ticket.");
  }
}

export async function confirmResolution(input: {
  ticketId: string;
  userId: string;
}): Promise<void> {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from("tickets")
    .update({ status: "closed" })
    .eq("id", input.ticketId)
    .eq("created_by", input.userId)
    .eq("status", "resolved")
    .select("id");

  if (error) throw new Error(describeDbError(error));
  if (!data || data.length === 0) {
    throw new Error("This ticket is not awaiting your confirmation.");
  }
}

export async function reopenTicket(ticketId: string): Promise<void> {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from("tickets")
    .update({ status: "in_progress" })
    .eq("id", ticketId)
    .eq("status", "resolved")
    .select("id");

  if (error) throw new Error(describeDbError(error));
  if (!data || data.length === 0) {
    throw new Error("This ticket cannot be reopened.");
  }
}

export async function assignTicket(
  ticketId: string,
  staffId: string | null,
): Promise<void> {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from("tickets")
    .update({ assigned_to: staffId })
    .eq("id", ticketId)
    .select("id");

  if (error) throw new Error(describeDbError(error));
  if (!data || data.length === 0) throw new Error("Ticket not found.");
}

export async function reassignDepartment(
  ticketId: string,
  departmentId: string,
): Promise<void> {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from("tickets")
    .update({ department_id: departmentId, assigned_to: null })
    .eq("id", ticketId)
    .select("id");

  if (error) throw new Error(describeDbError(error));
  if (!data || data.length === 0) throw new Error("Ticket not found.");
}

export async function setPriority(
  ticketId: string,
  priority: TicketPriority,
): Promise<void> {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from("tickets")
    .update({ priority })
    .eq("id", ticketId)
    .select("id");

  if (error) throw new Error(describeDbError(error));
  if (!data || data.length === 0) {
    throw new Error("You do not have access to this ticket.");
  }
}

export async function adminSetStatus(
  ticketId: string,
  status: "open" | "in_progress" | "resolved" | "closed",
  note: string,
): Promise<void> {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from("tickets")
    .update({
      status,
      ...(status === "resolved" ? { resolution_note: note } : {}),
      ...(status === "open" ? { assigned_to: null } : {}),
    })
    .eq("id", ticketId)
    .select("id");

  if (error) throw new Error(describeDbError(error));
  if (!data || data.length === 0) throw new Error("Ticket not found.");
}
