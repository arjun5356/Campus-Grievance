import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { Button, Field, Panel, Select, Textarea } from "@/components/common/ui";
import {
  adminSetStatus,
  assignTicket,
  claimTicket,
  confirmResolution,
  reassignDepartment,
  reopenTicket,
  resolveTicket,
  setPriority as setPriorityAction,
  startWork,
} from "@/services/ticket-actions";
import {
  PRIORITY_LABELS,
  STATUS_LABELS,
  TICKET_PRIORITIES,
} from "@/utils/constants";
import { adminStatusOptions, type TicketActionSet } from "@/utils/ticket-status";
import { resolutionSchema } from "@/utils/validation";
import type {
  Department,
  Profile,
  TicketDetail,
  TicketPriority,
  TicketStatus,
  UserRole,
} from "@/types";

export function TicketActionsPanel({
  ticket,
  actions,
  role,
  userId,
  departments,
  departmentStaff,
  onSuccess,
  onError,
}: {
  ticket: TicketDetail;
  actions: TicketActionSet;
  role: UserRole;
  userId: string;
  departments: Department[] | null;
  departmentStaff: Array<Pick<Profile, "id" | "full_name" | "department_id">>;
  onSuccess: (message: string) => void;
  onError: (message: string) => void;
}) {
  const [pending, setPending] = useState<string | null>(null);
  const [resolutionNote, setResolutionNote] = useState("");
  const [priority, setPriority] = useState<TicketPriority | "">("");
  const [assignee, setAssignee] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [adminStatus, setAdminStatus] = useState<TicketStatus | "">("");
  const [adminNote, setAdminNote] = useState("");

  const hasAnyAction =
    actions.canClaim ||
    actions.canStart ||
    actions.canResolve ||
    actions.canConfirm ||
    actions.canReopen ||
    actions.canAssign ||
    actions.canSetPriority ||
    role === "admin";

  if (!hasAnyAction) return null;

  async function run(
    key: string,
    action: () => Promise<void>,
    message: string,
  ) {
    setPending(key);
    try {
      await action();
      onSuccess(message);
    } catch (cause) {
      onError(
        cause instanceof Error
          ? cause.message
          : "The action could not be completed.",
      );
    } finally {
      setPending(null);
    }
  }

  return (
    <Panel title="Actions">
      <div className="space-y-4">
        {actions.canClaim && (
          <div>
            <p className="mb-2 text-[12px] leading-5 text-muted">
              Assign this ticket to yourself and move it into your queue.
            </p>
            <Button
              size="sm"
              variant="primary"
              disabled={pending !== null}
              onClick={() =>
                run(
                  "claim",
                  () =>
                    claimTicket({
                      ticketId: ticket.id,
                      userId,
                      departmentId: ticket.department_id as string,
                    }),
                  "Ticket claimed.",
                )
              }
            >
              {pending === "claim" ? "Claiming…" : "Claim ticket"}
            </Button>
          </div>
        )}

        {actions.canStart && !actions.canClaim && (
          <div>
            <p className="mb-2 text-[12px] leading-5 text-muted">
              Mark that work has started on this issue.
            </p>
            <Button
              size="sm"
              disabled={pending !== null}
              onClick={() =>
                run(
                  "start",
                  () => startWork(ticket.id),
                  "Ticket marked in progress.",
                )
              }
            >
              {pending === "start" ? "Updating…" : "Start work"}
            </Button>
          </div>
        )}

        {actions.canResolve && (
          <div className="border-t border-line pt-3">
            <Field
              label="Resolution note"
              htmlFor="resolution_note"
              required
              hint="Explain what was fixed. The reporter will see this."
            >
              <Textarea
                id="resolution_note"
                rows={3}
                maxLength={2000}
                placeholder="Replaced the failed switch port and tested connectivity."
                value={resolutionNote}
                onChange={(event) => setResolutionNote(event.target.value)}
                required
              />
            </Field>
            <Button
              size="sm"
              variant="primary"
              className="mt-2"
              disabled={pending !== null}
              onClick={() => {
                const parsed = resolutionSchema.safeParse({
                  resolution_note: resolutionNote,
                });
                if (!parsed.success) {
                  onError(
                    parsed.error.issues[0]?.message ??
                      "Describe the resolution.",
                  );
                  return;
                }
                void run(
                  "resolve",
                  () => resolveTicket(ticket.id, parsed.data.resolution_note),
                  "Ticket resolved.",
                );
              }}
            >
              {pending === "resolve" ? "Resolving…" : "Mark resolved"}
            </Button>
          </div>
        )}

        {actions.canReopen && (
          <div className="border-t border-line pt-3">
            <p className="mb-2 text-[12px] leading-5 text-muted">
              Return this ticket to the department if the problem is not
              actually fixed.
            </p>
            <Button
              size="sm"
              disabled={pending !== null}
              onClick={() =>
                run("reopen", () => reopenTicket(ticket.id), "Ticket reopened.")
              }
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {pending === "reopen" ? "Reopening…" : "Reopen ticket"}
            </Button>
          </div>
        )}

        {actions.canConfirm && (
          <div className="border-t border-line pt-3">
            <p className="mb-2 text-[12px] leading-5 text-muted">
              Close the ticket once you have confirmed the fix.
            </p>
            <Button
              size="sm"
              variant="primary"
              disabled={pending !== null}
              onClick={() =>
                run(
                  "confirm",
                  () => confirmResolution({ ticketId: ticket.id, userId }),
                  "Ticket closed.",
                )
              }
            >
              {pending === "confirm" ? "Closing…" : "Confirm and close"}
            </Button>
          </div>
        )}

        {actions.canSetPriority && (
          <div className="border-t border-line pt-3">
            <Field
              label="Priority"
              htmlFor="priority"
              hint="Changing priority recalculates the SLA deadline from the original creation time."
            >
              <Select
                id="priority"
                value={priority || ticket.priority}
                onChange={(event) =>
                  setPriority(event.target.value as TicketPriority)
                }
              >
                {TICKET_PRIORITIES.map((value) => (
                  <option key={value} value={value}>
                    {PRIORITY_LABELS[value]}
                  </option>
                ))}
              </Select>
            </Field>
            <Button
              size="sm"
              className="mt-2"
              disabled={pending !== null}
              onClick={() =>
                run(
                  "priority",
                  () =>
                    setPriorityAction(ticket.id, priority || ticket.priority),
                  "Priority updated.",
                )
              }
            >
              {pending === "priority" ? "Saving…" : "Update priority"}
            </Button>
          </div>
        )}

        {actions.canAssign && (
          <div className="border-t border-line pt-3">
            <Field
              label="Assignee"
              htmlFor="staff_id"
              hint={
                departmentStaff.length === 0
                  ? "No active staff in this department yet."
                  : "Only active staff in the ticket's department can be assigned."
              }
            >
              <Select
                id="staff_id"
                value={assignee || ticket.assigned_to || ""}
                onChange={(event) => setAssignee(event.target.value)}
                disabled={departmentStaff.length === 0}
              >
                <option value="">Unassigned</option>
                {departmentStaff.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.full_name}
                  </option>
                ))}
              </Select>
            </Field>
            <Button
              size="sm"
              className="mt-2"
              disabled={pending !== null || departmentStaff.length === 0}
              onClick={() =>
                run(
                  "assign",
                  () =>
                    assignTicket(
                      ticket.id,
                      assignee || ticket.assigned_to || null,
                    ),
                  "Assignee updated.",
                )
              }
            >
              {pending === "assign" ? "Assigning…" : "Update assignee"}
            </Button>
          </div>
        )}

        {role === "admin" && departments && (
          <div className="border-t border-line pt-3">
            <Field
              label="Department"
              htmlFor="department_id"
              hint="Moving a ticket clears any assignee outside the new team."
            >
              <Select
                id="department_id"
                value={departmentId || ticket.department_id || ""}
                onChange={(event) => setDepartmentId(event.target.value)}
                required
              >
                <option value="">Select department</option>
                {departments
                  .filter((department) => department.is_active)
                  .map((department) => (
                    <option key={department.id} value={department.id}>
                      {department.name}
                    </option>
                  ))}
              </Select>
            </Field>
            <Button
              size="sm"
              className="mt-2"
              disabled={pending !== null}
              onClick={() => {
                const target = departmentId || ticket.department_id;
                if (!target) {
                  onError("Select a department first.");
                  return;
                }
                void run(
                  "department",
                  () => reassignDepartment(ticket.id, target),
                  "Department updated.",
                );
              }}
            >
              {pending === "department" ? "Moving…" : "Update department"}
            </Button>
          </div>
        )}

        {role === "admin" && (
          <div className="border-t border-line pt-3">
            <Field
              label="Administrative status change"
              htmlFor="status"
              hint="Use this only to correct a stuck ticket; the department should normally drive the workflow."
            >
              <Select
                id="status"
                value={adminStatus}
                onChange={(event) =>
                  setAdminStatus(event.target.value as TicketStatus | "")
                }
              >
                <option value="">Select new status</option>
                {adminStatusOptions(ticket.status).map((status) => (
                  <option key={status} value={status}>
                    {STATUS_LABELS[status]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field
              label="Note"
              htmlFor="note"
              hint="Required when resolving."
              className="mt-2"
            >
              <Textarea
                id="note"
                rows={2}
                maxLength={2000}
                placeholder="Reason for the administrative change…"
                value={adminNote}
                onChange={(event) => setAdminNote(event.target.value)}
              />
            </Field>
            <Button
              size="sm"
              className="mt-2"
              disabled={pending !== null}
              onClick={() => {
                if (!adminStatus) {
                  onError("Select a new status.");
                  return;
                }
                if (adminStatus === "resolved" && adminNote.trim().length < 10) {
                  onError("Describe the resolution in at least 10 characters.");
                  return;
                }
                void run(
                  "status",
                  () =>
                    adminSetStatus(
                      ticket.id,
                      adminStatus as
                        | "open"
                        | "in_progress"
                        | "resolved"
                        | "closed",
                      adminNote,
                    ),
                  "Status updated.",
                );
              }}
            >
              {pending === "status" ? "Saving…" : "Apply status"}
            </Button>
          </div>
        )}
      </div>
    </Panel>
  );
}
