import { useState } from "react";
import { Alert, Button, Textarea } from "@/components/common/ui";
import { addComment } from "@/services/ticket-actions";
import { commentSchema, fieldErrors } from "@/utils/validation";

export function CommentForm({
  ticketId,
  userId,
  canInternal,
  onPosted,
}: {
  ticketId: string;
  userId: string;
  canInternal: boolean;
  onPosted: () => void;
}) {
  const [body, setBody] = useState("");
  const [isInternal, setIsInternal] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const parsed = commentSchema.safeParse({ body, is_internal: isInternal });
    if (!parsed.success) {
      setError(Object.values(fieldErrors(parsed.error))[0] ?? "Invalid comment.");
      return;
    }

    setPending(true);
    try {
      await addComment({
        ticketId,
        userId,
        body: parsed.data.body,
        isInternal: parsed.data.is_internal,
      });
      setBody("");
      setIsInternal(false);
      onPosted();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not post the comment.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-2 border-t border-line px-4 py-3"
    >
      {error && <Alert>{error}</Alert>}
      <Textarea
        value={body}
        onChange={(event) => setBody(event.target.value)}
        rows={3}
        maxLength={5000}
        placeholder="Add an update or ask a question…"
        aria-label="Comment"
        required
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        {canInternal ? (
          <label className="flex items-center gap-2 text-[12px] text-muted">
            <input
              type="checkbox"
              checked={isInternal}
              onChange={(event) => setIsInternal(event.target.checked)}
              className="h-3.5 w-3.5 accent-accent"
            />
            Internal note — hidden from students
          </label>
        ) : (
          <span className="text-[11.5px] text-muted">
            Visible to the reporter and the department.
          </span>
        )}
        <Button type="submit" size="sm" variant="primary" disabled={pending}>
          {pending ? "Posting…" : "Add comment"}
        </Button>
      </div>
    </form>
  );
}
