import { RotateCcw } from "lucide-react";
import { Panel } from "@/components/ui/panel";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Field, Select, Textarea } from "@/components/ui/field";
import {
  PRIORITY_LABELS,
  STATUS_LABELS,
  TICKET_PRIORITIES,
} from "@/lib/constants";
import { adminStatusOptions, type TicketActionSet } from "@/lib/domain/ticket-status";
import type { Department, Profile, TicketDetail, UserRole } from "@/lib/types";
import {
  adminSetStatus,
  assignTicket,
  claimTicket,
  confirmResolution,
  reassignDepartment,
  reopenTicket,
  resolveTicket,
  setPriority,
  startWork,
} from "@/app/(app)/tickets/actions";

export function TicketActionsPanel({
  ticket,
  actions,
  role,
  departments,
  departmentStaff,
}: {
  ticket: TicketDetail;
  actions: TicketActionSet;
  role: UserRole;
  departments: Department[] | null;
  departmentStaff: Array<Pick<Profile, "id" | "full_name" | "department_id">>;
}) {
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

  return (
    <Panel title="Actions">
      <div className="space-y-4">
        {actions.canClaim && (
          <ActionForm action={claimTicket} hidden={{ ticket_id: ticket.id }}>
            <p className="mb-2 text-[12px] leading-5 text-muted">
              Assign this ticket to yourself and move it into your queue.
            </p>
            <SubmitButton variant="primary" size="sm" pendingLabel="Claiming…">
              Claim ticket
            </SubmitButton>
          </ActionForm>
        )}

        {actions.canStart && !actions.canClaim && (
          <ActionForm action={startWork} hidden={{ ticket_id: ticket.id }}>
            <p className="mb-2 text-[12px] leading-5 text-muted">
              Mark that work has started on this issue.
            </p>
            <SubmitButton size="sm" pendingLabel="Updating…">
              Start work
            </SubmitButton>
          </ActionForm>
        )}

        {actions.canResolve && (
          <ActionForm
            action={resolveTicket}
            hidden={{ ticket_id: ticket.id }}
            className="border-t border-line pt-3"
          >
            <Field
              label="Resolution note"
              htmlFor="resolution_note"
              required
              hint="Explain what was fixed. The reporter will see this."
            >
              <Textarea
                id="resolution_note"
                name="resolution_note"
                rows={3}
                maxLength={2000}
                placeholder="Replaced the failed switch port and tested connectivity."
                required
              />
            </Field>
            <SubmitButton
              variant="primary"
              size="sm"
              pendingLabel="Resolving…"
              className="mt-2"
            >
              Mark resolved
            </SubmitButton>
          </ActionForm>
        )}

        {actions.canReopen && (
          <ActionForm
            action={reopenTicket}
            hidden={{ ticket_id: ticket.id }}
            className="border-t border-line pt-3"
          >
            <p className="mb-2 text-[12px] leading-5 text-muted">
              Return this ticket to the department if the problem is not
              actually fixed.
            </p>
            <SubmitButton size="sm" pendingLabel="Reopening…">
              <RotateCcw className="h-3.5 w-3.5" />
              Reopen ticket
            </SubmitButton>
          </ActionForm>
        )}

        {actions.canConfirm && (
          <ActionForm
            action={confirmResolution}
            hidden={{ ticket_id: ticket.id }}
            className="border-t border-line pt-3"
          >
            <p className="mb-2 text-[12px] leading-5 text-muted">
              Close the ticket once you have confirmed the fix.
            </p>
            <SubmitButton variant="primary" size="sm" pendingLabel="Closing…">
              Confirm and close
            </SubmitButton>
          </ActionForm>
        )}

        {actions.canSetPriority && (
          <ActionForm
            action={setPriority}
            hidden={{ ticket_id: ticket.id }}
            className="border-t border-line pt-3"
          >
            <Field
              label="Priority"
              htmlFor="priority"
              hint="Changing priority recalculates the SLA deadline from the original creation time."
            >
              <Select
                key={`priority-${ticket.priority}`}
                id="priority"
                name="priority"
                defaultValue={ticket.priority}
              >
                {TICKET_PRIORITIES.map((value) => (
                  <option key={value} value={value}>
                    {PRIORITY_LABELS[value]}
                  </option>
                ))}
              </Select>
            </Field>
            <SubmitButton size="sm" pendingLabel="Saving…" className="mt-2">
              Update priority
            </SubmitButton>
          </ActionForm>
        )}

        {actions.canAssign && (
          <ActionForm
            action={assignTicket}
            hidden={{ ticket_id: ticket.id }}
            className="border-t border-line pt-3"
          >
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
                key={`assignee-${ticket.assigned_to ?? "none"}`}
                id="staff_id"
                name="staff_id"
                defaultValue={ticket.assigned_to ?? ""}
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
            <SubmitButton
              size="sm"
              pendingLabel="Assigning…"
              className="mt-2"
              disabled={departmentStaff.length === 0}
            >
              Update assignee
            </SubmitButton>
          </ActionForm>
        )}

        {role === "admin" && departments && (
          <ActionForm
            action={reassignDepartment}
            hidden={{ ticket_id: ticket.id }}
            className="border-t border-line pt-3"
          >
            <Field
              label="Department"
              htmlFor="department_id"
              hint="Moving a ticket clears any assignee outside the new team."
            >
              <Select
                key={`department-${ticket.department_id ?? "none"}`}
                id="department_id"
                name="department_id"
                defaultValue={ticket.department_id ?? ""}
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
            <SubmitButton size="sm" pendingLabel="Moving…" className="mt-2">
              Update department
            </SubmitButton>
          </ActionForm>
        )}

        {role === "admin" && (
          <ActionForm
            action={adminSetStatus}
            hidden={{ ticket_id: ticket.id }}
            className="border-t border-line pt-3"
          >
            <Field
              label="Administrative status change"
              htmlFor="status"
              hint="Use this only to correct a stuck ticket; the department should normally drive the workflow."
            >
              <Select
                key={`status-${ticket.status}`}
                id="status"
                name="status"
                defaultValue=""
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
                name="note"
                rows={2}
                maxLength={2000}
                placeholder="Reason for the administrative change…"
              />
            </Field>
            <SubmitButton size="sm" pendingLabel="Saving…" className="mt-2">
              Apply status
            </SubmitButton>
          </ActionForm>
        )}
      </div>
    </Panel>
  );
}
