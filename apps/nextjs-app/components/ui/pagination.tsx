import Link from "next/link";
import { cn } from "@/lib/utils";

export function Pagination({
  page,
  totalPages,
  total,
  basePath,
  params,
}: {
  page: number;
  totalPages: number;
  total: number;
  basePath: string;
  params: Record<string, string | undefined>;
}) {
  if (total === 0) return null;

  const href = (target: number) => {
    const search = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value) search.set(key, value);
    });
    if (target > 1) search.set("page", String(target));
    const query = search.toString();
    return query ? `${basePath}?${query}` : basePath;
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3">
      <p className="text-[12px] text-muted num">
        Page {page} of {Math.max(totalPages, 1)} · {total} record{total === 1 ? "" : "s"}
      </p>
      <div className="flex items-center gap-1.5">
        <PageLink
          href={href(page - 1)}
          disabled={page <= 1}
          label="Previous"
        />
        <PageLink
          href={href(page + 1)}
          disabled={page >= totalPages}
          label="Next"
        />
      </div>
    </div>
  );
}

function PageLink({
  href,
  disabled,
  label,
}: {
  href: string;
  disabled: boolean;
  label: string;
}) {
  const className =
    "inline-flex h-7 items-center rounded-md border border-line-strong px-2.5 text-[12px] font-medium transition-colors";
  if (disabled) {
    return (
      <span className={cn(className, "cursor-not-allowed text-faint")}>{label}</span>
    );
  }
  return (
    <Link href={href} prefetch={false} className={cn(className, "bg-surface text-ink hover:bg-canvas")}>
      {label}
    </Link>
  );
}
