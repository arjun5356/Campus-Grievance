import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function EmptyState({
  title,
  description,
  action,
  className,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-1.5 px-6 py-12 text-center",
        className,
      )}
    >
      <p className="text-[13.5px] font-medium text-ink">{title}</p>
      {description && (
        <p className="max-w-sm text-[12.5px] leading-5 text-muted">{description}</p>
      )}
      {action && <div className="mt-2.5">{action}</div>}
    </div>
  );
}

const alertTones = {
  error: "border-danger/20 bg-danger-soft text-danger",
  success: "border-positive/20 bg-positive-soft text-positive",
  info: "border-accent-line bg-accent-soft text-accent",
};

export function Alert({
  tone = "error",
  children,
  className,
}: {
  tone?: keyof typeof alertTones;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "rounded-lg border px-3.5 py-2.5 text-[12.5px] leading-5",
        alertTones[tone],
        className,
      )}
    >
      {children}
    </div>
  );
}
