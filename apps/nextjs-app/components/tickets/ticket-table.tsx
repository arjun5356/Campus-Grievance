import Link from "next/link";
import { ArrowUpDown } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { TBody, TD, TH, THead, TR, Table } from "@/components/ui/table";
import { PriorityBadge, SlaCell, StatusBadge } from "@/components/tickets/badges";
import { formatDate, initials } from "@/lib/format";
import type { TicketListRow } from "@/lib/types";

export function TicketTable({
  tickets,
  showDepartment = true,
  showAssignee = false,
  emptyTitle = "No tickets to show",
  emptyDescription = "Tickets will appear here as they are reported.",
}: {
  tickets: TicketListRow[];
  showDepartment?: boolean;
  showAssignee?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
}) {
  if (tickets.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <Table minWidth="min-w-[900px]">
      <THead>
        <tr>
          <TH>
            <span className="inline-flex items-center gap-1">
              Ticket ID
              <ArrowUpDown className="h-3 w-3 text-faint" />
            </span>
          </TH>
          <TH>
            <span className="inline-flex items-center gap-1">
              Subject
              <ArrowUpDown className="h-3 w-3 text-faint" />
            </span>
          </TH>
          <TH>
            <span className="inline-flex items-center gap-1">
              Priority
              <ArrowUpDown className="h-3 w-3 text-faint" />
            </span>
          </TH>
          <TH>Status</TH>
          {showDepartment && <TH>Department</TH>}
          {showAssignee && <TH>Assignee</TH>}
          <TH>SLA</TH>
          <TH align="right">
            <span className="inline-flex items-center gap-1">
              Updated
              <ArrowUpDown className="h-3 w-3 text-faint" />
            </span>
          </TH>
        </tr>
      </THead>
      <TBody>
        {tickets.map((ticket) => {
          const isOpenOrNew = ticket.status === "open";
          const personName = ticket.assignee?.full_name;
          return (
            <TR key={ticket.id} className="relative">
              <TD className="whitespace-nowrap">
                <span className="inline-flex items-center gap-2 font-mono text-[12px] font-medium text-ink">
                  {isOpenOrNew ? (
                    <span
                      aria-label="Open"
                      className="h-1.5 w-1.5 shrink-0 rounded-full bg-danger-dot"
                    />
                  ) : (
                    <span className="h-1.5 w-1.5 shrink-0" aria-hidden />
                  )}
                  {ticket.ticket_number}
                </span>
              </TD>
              <TD>
                <Link
                  href={`/tickets/${ticket.id}`}
                  prefetch={false}
                  className="block max-w-[360px] after:absolute after:inset-0 focus-visible:outline-none"
                >
                  <span className="block truncate text-[13px] font-medium text-ink group-hover:text-accent">
                    {ticket.title}
                  </span>
                  <span className="mt-0.5 block truncate text-[11.5px] text-muted">
                    {ticket.category?.name ?? "Uncategorised"} ·{" "}
                    {ticket.location?.name ?? "Unknown location"}
                  </span>
                </Link>
              </TD>
              <TD>
                <PriorityBadge priority={ticket.priority} />
              </TD>
              <TD>
                <StatusBadge status={ticket.status} />
              </TD>
              {showDepartment && (
                <TD>
                  <span className="text-[12.5px] text-ink-soft">
                    {ticket.department?.name ?? (
                      <span className="font-medium text-warn">Awaiting triage</span>
                    )}
                  </span>
                </TD>
              )}
              {showAssignee && (
                <TD>
                  {personName ? (
                    <span className="inline-flex items-center gap-2 text-[12.5px] text-ink">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#EAECF0] text-[9.5px] font-semibold text-ink-soft">
                        {initials(personName)}
                      </span>
                      <span className="truncate">{personName}</span>
                    </span>
                  ) : (
                    <span className="text-[12.5px] font-medium text-ink-soft">
                      + Assign staff
                    </span>
                  )}
                </TD>
              )}
              <TD>
                <SlaCell ticket={ticket} />
              </TD>
              <TD align="right">
                <span className="whitespace-nowrap text-[12px] text-muted">
                  {formatDate(ticket.updated_at)}
                </span>
              </TD>
            </TR>
          );
        })}
      </TBody>
    </Table>
  );
}
