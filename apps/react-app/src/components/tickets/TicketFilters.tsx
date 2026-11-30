import { useSearchParams } from "react-router-dom";
import { Search } from "lucide-react";
import { Button, controlClass, Select } from "@/components/common/ui";
import {
  PRIORITY_LABELS,
  STATUS_LABELS,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
} from "@/utils/constants";
import { cn } from "@/utils/cn";
import { readFilters } from "@/utils/ticket-filters";
import type { Category, Department } from "@/types";

export function TicketFilters({
  categories,
  departments,
  showDepartment,
  showMine,
}: {
  categories: Category[];
  departments?: Department[];
  showDepartment: boolean;
  showMine: boolean;
}) {
  const [params, setParams] = useSearchParams();
  const current = readFilters(params);

  const selectClass = cn(controlClass, "h-8 w-auto rounded-md py-0 text-[12.5px]");

  function update(name: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    next.delete("page");
    setParams(next);
  }

  return (
    <form
      className="flex flex-wrap items-center gap-2 border-b border-line bg-surface px-4 py-3"
      onSubmit={(event) => {
        event.preventDefault();
        const value = new FormData(event.currentTarget).get("q");
        update("q", typeof value === "string" ? value.trim() : "");
      }}
    >
      <label className="sr-only" htmlFor="filter-q">
        Search tickets
      </label>
      <div className="relative">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-faint" />
        <input
          key={current.q}
          id="filter-q"
          name="q"
          defaultValue={current.q}
          placeholder="Search"
          className={cn(selectClass, "w-48 pl-8")}
        />
      </div>

      <Select
        value={current.status}
        onChange={(event) => update("status", event.target.value)}
        className={selectClass}
        aria-label="Status"
      >
        <option value="">Status: All</option>
        {TICKET_STATUSES.map((status) => (
          <option key={status} value={status}>
            {STATUS_LABELS[status]}
          </option>
        ))}
      </Select>

      <Select
        value={current.category}
        onChange={(event) => update("category", event.target.value)}
        className={selectClass}
        aria-label="Category"
      >
        <option value="">Category: All</option>
        {categories.map((category) => (
          <option key={category.id} value={category.id}>
            {category.name}
          </option>
        ))}
      </Select>

      <Select
        value={current.priority}
        onChange={(event) => update("priority", event.target.value)}
        className={selectClass}
        aria-label="Priority"
      >
        <option value="">Priority: All</option>
        {TICKET_PRIORITIES.map((priority) => (
          <option key={priority} value={priority}>
            {PRIORITY_LABELS[priority]}
          </option>
        ))}
      </Select>

      <Select
        value={current.sla}
        onChange={(event) => update("sla", event.target.value)}
        className={selectClass}
        aria-label="SLA state"
      >
        <option value="">SLA: All</option>
        <option value="overdue">Overdue</option>
        <option value="due_soon">Due within 4 hours</option>
      </Select>

      {showDepartment && departments && (
        <Select
          value={current.department}
          onChange={(event) => update("department", event.target.value)}
          className={selectClass}
          aria-label="Department"
        >
          <option value="">Department: All</option>
          <option value="unassigned">Awaiting triage</option>
          {departments.map((department) => (
            <option key={department.id} value={department.id}>
              {department.name}
            </option>
          ))}
        </Select>
      )}

      {showMine && (
        <label className="flex h-8 items-center gap-2 rounded-md border border-line-strong bg-surface px-2.5 text-[12.5px] text-ink-soft">
          <input
            type="checkbox"
            checked={current.mine}
            onChange={(event) =>
              update("mine", event.target.checked ? "1" : "")
            }
            className="h-3.5 w-3.5 accent-accent"
          />
          Only mine
        </label>
      )}

      <Button type="submit" variant="secondary" size="sm" className="h-8">
        Apply
      </Button>

      <button
        type="button"
        onClick={() => setParams(new URLSearchParams())}
        className="flex h-8 items-center px-1.5 text-[12.5px] font-medium text-muted underline-offset-2 hover:text-ink hover:underline"
      >
        Clear
      </button>
    </form>
  );
}
