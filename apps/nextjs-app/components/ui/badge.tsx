import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { Tone } from "@/lib/types";

const tones: Record<Tone, string> = {
  neutral: "bg-[#F2F4F7] text-[#344054]",
  accent: "bg-accent-soft text-accent",
  positive: "bg-positive-soft text-positive",
  warn: "bg-warn-soft text-warn",
  danger: "bg-danger-soft text-danger",
};

const dotTones: Record<Tone, string> = {
  neutral: "bg-[#667085]",
  accent: "bg-accent",
  positive: "bg-positive-dot",
  warn: "bg-warn-dot",
  danger: "bg-danger-dot",
};

export function Badge({
  children,
  tone = "neutral",
  dot = false,
  className,
}: {
  children: ReactNode;
  tone?: Tone;
  dot?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11.5px] font-medium leading-4",
        tones[tone],
        className,
      )}
    >
      {dot && (
        <span
          aria-hidden
          className={cn("h-1.5 w-1.5 shrink-0 rounded-full", dotTones[tone])}
        />
      )}
      {children}
    </span>
  );
}
