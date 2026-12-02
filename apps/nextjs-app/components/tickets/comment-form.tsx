"use client";

import { useActionState } from "react";
import { addComment } from "@/app/(app)/tickets/actions";
import { SubmitButton } from "@/components/ui/action-form";
import { Textarea } from "@/components/ui/field";

export function CommentForm({
  ticketId,
  canInternal,
}: {
  ticketId: string;
  canInternal: boolean;
}) {
  const [state, action] = useActionState(addComment, null);
  const preservedBody = state?.values?.body ?? "";

  return (
    <form action={action} className="space-y-2 border-t border-line px-4 py-3">
      <input type="hidden" name="ticket_id" value={ticketId} />
      <Textarea
        key={`comment-${preservedBody}-${state?.success ?? ""}`}
        name="body"
        rows={3}
        maxLength={5000}
        defaultValue={preservedBody}
        placeholder="Add an update or ask a question…"
        aria-label="Comment"
        required
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        {canInternal ? (
          <label className="flex items-center gap-2 text-[12px] text-muted">
            <input
              type="checkbox"
              name="is_internal"
              className="h-3.5 w-3.5 accent-accent"
            />
            Internal note — hidden from students
          </label>
        ) : (
          <span className="text-[11.5px] text-muted">
            Visible to the reporter and the department.
          </span>
        )}
        <SubmitButton size="sm" variant="primary" pendingLabel="Posting…">
          Add comment
        </SubmitButton>
      </div>
      {state?.error && (
        <p role="alert" className="text-[11.5px] leading-4 text-danger">
          {state.error}
        </p>
      )}
      {state?.success && (
        <p role="status" className="text-[11.5px] leading-4 text-positive">
          {state.success}
        </p>
      )}
    </form>
  );
}
