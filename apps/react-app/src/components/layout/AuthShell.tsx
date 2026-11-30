import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2 } from "lucide-react";

const points = [
  "Report maintenance, IT, hostel and academic issues to the right department.",
  "Track resolution deadlines and see exactly where a ticket stands.",
  "Compare user-reported network quality across campus buildings.",
];

export function AuthShell({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="flex min-h-screen bg-canvas">
      <aside className="hidden w-[42%] max-w-[540px] flex-col justify-between border-r border-line bg-surface px-10 py-9 lg:flex">
        <Link to="/" className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-[12px] font-semibold text-white shadow-[0_1px_2px_rgba(242,100,25,0.22)]">
            CO
          </span>
          <span className="leading-tight">
            <span className="block text-[14px] font-semibold text-ink">
              Campus Operations
            </span>
            <span className="block text-[11px] uppercase tracking-wide text-muted">
              University facilities office
            </span>
          </span>
        </Link>

        <div className="max-w-sm">
          <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
            Grievance · Maintenance · Network
          </p>
          <h2 className="mt-2 text-[23px] leading-8 text-ink">
            A single record of campus issues, from report to resolution.
          </h2>
          <ul className="mt-6 space-y-3">
            {points.map((point) => (
              <li
                key={point}
                className="flex gap-2.5 text-[13px] leading-5 text-ink-soft"
              >
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                  strokeWidth={1.75}
                />
                {point}
              </li>
            ))}
          </ul>
        </div>

        <p className="text-[11.5px] leading-5 text-muted">
          Access is limited to registered students, department staff and
          administrators.
        </p>
      </aside>

      <main className="flex flex-1 items-center justify-center px-5 py-12 sm:px-8">
        <div className="w-full max-w-[380px] rounded-2xl border border-line bg-surface p-7 shadow-[0_1px_3px_rgba(16,24,40,0.04)]">
          <div className="mb-7 flex items-center gap-2.5 lg:hidden">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-[12px] font-semibold text-white">
              CO
            </span>
            <span className="text-[14px] font-semibold text-ink">
              Campus Operations
            </span>
          </div>

          <h1 className="text-[21px] font-semibold text-ink">{title}</h1>
          <p className="mt-1 text-[13px] leading-5 text-muted">{description}</p>

          <div className="mt-6">{children}</div>

          {footer && (
            <div className="mt-6 border-t border-line pt-4 text-[12.5px] text-muted">
              {footer}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
