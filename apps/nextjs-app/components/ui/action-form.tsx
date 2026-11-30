"use client";

import { useActionState, type ReactNode } from "react";
import { Button, type ButtonProps } from "@/components/ui/button";
import type { ActionState } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useFormStatus } from "react-dom";

export function SubmitButton({
  children,
  pendingLabel = "Saving…",
  ...props
}: ButtonProps & { pendingLabel?: string }) {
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
}: {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  children: ReactNode;
  className?: string;
  hidden?: Record<string, string>;
  errorClassName?: string;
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
