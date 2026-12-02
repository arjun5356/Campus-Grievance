import Link from "next/link";
import { Search } from "lucide-react";
import { controlClass } from "@/components/ui/field";
import {
  PRIORITY_LABELS,
  STATUS_LABELS,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
} from "@/lib/constants";
import type { Category, Department } from "@/lib/types";
import { cn } from "@/lib/utils";

export function TicketFilters({
  categories,
  departments,
  current,
  showDepartment,
  showMine,
  basePath,
}: {
  categories: Category[];
  departments?: Department[];
  current: {
    status?: string;
    category?: string;
    priority?: string;
    department?: string;
    sla?: string;
    q?: string;
    mine?: string;
  };
  showDepartment: boolean;
  showMine: boolean;
  basePath: string;
}) {
  const selectClass = cn(controlClass, "h-8 w-auto rounded-md py-0 text-[12.5px]");

  return (
    <form
      key={JSON.stringify(current)}
      method="get"
      className="flex flex-wrap items-center gap-2 border-b border-line bg-surface px-4 py-3"
    >
      <label className="sr-only" htmlFor="filter-q">
        Search tickets
      </label>
      <div className="relative">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-faint" />
        <input
          id="filter-q"
          name="q"
          defaultValue={current.q}
          placeholder="Search"
          className={cn(selectClass, "w-48 pl-8")}
        />
      </div>

      <select name="status" defaultValue={current.status ?? ""} className={selectClass} aria-label="Status">
        <option value="">Status: All</option>
        {TICKET_STATUSES.map((status) => (
          <option key={status} value={status}>
            {STATUS_LABELS[status]}
          </option>
        ))}
      </select>

      <select name="category" defaultValue={current.category ?? ""} className={selectClass} aria-label="Category">
        <option value="">Category: All</option>
        {categories.map((category) => (
          <option key={category.id} value={category.id}>
            {category.name}
          </option>
        ))}
      </select>

      <select name="priority" defaultValue={current.priority ?? ""} className={selectClass} aria-label="Priority">
        <option value="">Priority: All</option>
        {TICKET_PRIORITIES.map((priority) => (
          <option key={priority} value={priority}>
            {PRIORITY_LABELS[priority]}
          </option>
        ))}
      </select>

      <select name="sla" defaultValue={current.sla ?? ""} className={selectClass} aria-label="SLA state">
        <option value="">SLA: All</option>
        <option value="overdue">Overdue</option>
        <option value="due_soon">Due within 4 hours</option>
      </select>

      {showDepartment && departments && (
        <select name="department" defaultValue={current.department ?? ""} className={selectClass} aria-label="Department">
          <option value="">Department: All</option>
          <option value="unassigned">Awaiting triage</option>
          {departments.map((department) => (
            <option key={department.id} value={department.id}>
              {department.name}
            </option>
          ))}
        </select>
      )}

      {showMine && (
        <label className="flex h-8 items-center gap-2 rounded-md border border-line-strong bg-surface px-2.5 text-[12.5px] text-ink-soft">
          <input
            type="checkbox"
            name="mine"
            value="1"
            defaultChecked={current.mine === "1"}
            className="h-3.5 w-3.5 accent-accent"
          />
          Only mine
        </label>
      )}

      <button
        type="submit"
        className="h-8 rounded-md border border-line-strong bg-surface px-3 text-[12.5px] font-medium text-ink transition-colors hover:bg-canvas"
      >
        Apply
      </button>

      <Link
        href={basePath}
        prefetch={false}
        className="flex h-8 items-center px-1.5 text-[12.5px] font-medium text-muted underline-offset-2 hover:text-ink hover:underline"
      >
        Clear
      </Link>
    </form>
  );
}
