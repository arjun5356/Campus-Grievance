"use client";

import { useActionState } from "react";
import { Button } from "@/react/components/ui/button";
import { cn } from "@/lib/utils";
import { useFormStatus } from "react-dom";

export function SubmitButton({
  children,
  pendingLabel = "Saving…",
  ...props
}) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} {...props}>
      {pending ? pendingLabel : children}
    </Button>
  );
}

/**
 * Standard form wrapper for server actions: renders the action's error banner
 * and keeps children able to use <SubmitButton/>.
 */
export function ActionForm({
  action,
  children,
  className,
  hidden,
  errorClassName,
}) {
  const [state, formAction] = useActionState(action, null);

  return (
    <form action={formAction} className={className}>
      {hidden &&
        Object.entries(hidden).map(([name, value]) => (
          <input key={name} type="hidden" name={name} value={value} />
        ))}
      {children}
      {state?.error && (
        <p role="alert" className={cn("mt-2 text-[11.5px] leading-4 text-danger", errorClassName)}>
          {state.error}
        </p>
      )}
      {state?.success && (
        <p role="status" className="mt-2 text-[11.5px] leading-4 text-positive">
          {state.success}
        </p>
      )}
    </form>
  );
}
