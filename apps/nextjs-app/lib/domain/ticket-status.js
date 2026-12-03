export function ticketActions(
  ticket,
  role,
  userId,
  departmentId,
) {
  const sameDepartment =
    role === "staff" &&
    departmentId !== null &&
    ticket.department_id === departmentId;
  const isOpen = ticket.status === "open";
  const isAssigned = ticket.status === "assigned";
  const isInProgress = ticket.status === "in_progress";
  const isResolved = ticket.status === "resolved";
  const isCreator = ticket.created_by === userId;

  return {
    canClaim: sameDepartment && isOpen && ticket.assigned_to === null,
    canStart:
      (sameDepartment || role === "admin") && (isOpen || isAssigned),
    canResolve: role === "admin" ? isInProgress : sameDepartment && isInProgress,
    // Whoever reported the ticket confirms or rejects the fix, whatever their
    // role. The database enforces the same rule for resolved tickets.
    canConfirm: isCreator && isResolved,
    canReopen:
      isResolved && (isCreator || sameDepartment || role === "admin"),
    canClose: role === "admin" && ticket.status !== "closed",
    canAssign: role === "admin",
    canSetPriority: role === "admin" || sameDepartment,
    canComment: true,
    canCommentInternally: role === "staff" || role === "admin",
  };
}

/**
 * Assignment is a separate control, so "assigned" is never offered as a manual
 * status target: the database would reject it without an assignee.
 */
export function adminStatusOptions(status) {
  const all = ["open", "in_progress", "resolved", "closed"];
  return all.filter((option) => option !== status);
}
