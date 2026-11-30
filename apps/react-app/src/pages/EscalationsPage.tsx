import { Link } from "react-router-dom";
import {
  Badge,
  EmptyState,
  ErrorBlock,
  LoadingBlock,
  PageHeader,
  Panel,
  StatStrip,
} from "@/components/common/ui";
import { Table, TBody, TD, TH, THead, TR } from "@/components/common/table";
import { PriorityBadge, SlaCell } from "@/components/common/Badges";
import { TicketTable } from "@/components/tickets/TicketTable";
import { useAuth } from "@/context/auth-context";
import { useDueSoonTickets, useOverdueTickets } from "@/hooks/queries";
import { usePageTitle } from "@/hooks/usePageTitle";
import { ESCALATION_LABELS } from "@/utils/constants";
import { formatDuration } from "@/utils/format";
import { computeSla, escalationLevel } from "@/utils/sla";

export default function EscalationsPage() {
  usePageTitle("Escalations");
  const { profile } = useAuth();
  const overdue = useOverdueTickets(200);
  const dueSoon = useDueSoonTickets();

  if (!profile) return null;

  const rows = (overdue.data ?? []).map((ticket) => {
    const sla = computeSla(ticket);
    return {
      ticket,
      sla,
      level: escalationLevel(sla.overdueHours),
      overdueHours: sla.overdueHours ?? 0,
    };
  });

  const counts = {
    L1: rows.filter((row) => row.level === "L1").length,
    L2: rows.filter((row) => row.level === "L2").length,
    L3: rows.filter((row) => row.level === "L3").length,
  };
  const oldest = rows[0]?.overdueHours ?? 0;

  return (
    <>
      <PageHeader
        title="Escalations"
        description={
          profile.role === "staff"
            ? "Overdue work in your department, grouped by how far past the deadline it is."
            : "Overdue tickets across every department, ordered by escalation level."
        }
      />

      <StatStrip
        items={[
          { label: "Level 1", value: counts.L1, hint: "Up to 24h overdue" },
          { label: "Level 2", value: counts.L2, hint: "24–72h overdue" },
          {
            label: "Level 3",
            value: (
              <span className={counts.L3 > 0 ? "text-danger" : undefined}>
                {counts.L3}
              </span>
            ),
            hint: "More than 72h overdue",
          },
          { label: "Total overdue", value: rows.length, hint: "Active tickets" },
          {
            label: "Longest delay",
            value: rows.length > 0 ? formatDuration(oldest * 3600000) : "—",
            hint: "Past the SLA deadline",
          },
        ]}
      />

      <Panel
        title="Overdue tickets"
        description="Escalation levels are derived from the SLA deadline: L1 at any overdue time, L2 after 24 hours, L3 after 72 hours."
        flush
      >
        {overdue.error ? (
          <ErrorBlock message={overdue.error} onRetry={overdue.refetch} />
        ) : overdue.loading ? (
          <div className="p-4">
            <LoadingBlock label="Loading overdue tickets" />
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            title="No overdue tickets"
            description="Every active ticket is currently within its resolution window."
          />
        ) : (
          <Table minWidth="min-w-[900px]">
            <THead>
              <tr>
                <TH>Level</TH>
                <TH>Ticket</TH>
                <TH>Department</TH>
                <TH>Priority</TH>
                <TH>Assignee</TH>
                <TH>Overdue</TH>
                <TH align="right">Deadline</TH>
              </tr>
            </THead>
            <TBody>
              {rows.map(({ ticket, level, overdueHours }) => (
                <TR key={ticket.id} className="relative">
                  <TD>
                    <Badge
                      tone={
                        level === "L3"
                          ? "danger"
                          : level === "L2"
                            ? "warn"
                            : "neutral"
                      }
                    >
                      {level ?? "—"}
                    </Badge>
                  </TD>
                  <TD>
                    <Link
                      to={`/tickets/${ticket.id}`}
                      className="block max-w-[360px] after:absolute after:inset-0 focus-visible:outline-none"
                    >
                      <span className="flex items-baseline gap-2">
                        <span className="font-mono text-[11.5px] text-muted">
                          {ticket.ticket_number}
                        </span>
                        <span className="truncate text-[13px] font-medium text-ink">
                          {ticket.title}
                        </span>
                      </span>
                      <span className="mt-0.5 block text-[11.5px] text-muted">
                        {ticket.category?.name ?? "Uncategorised"} ·{" "}
                        {ticket.location?.name ?? "Unknown location"}
                      </span>
                    </Link>
                  </TD>
                  <TD>
                    <span className="text-[12.5px]">
                      {ticket.department?.name ?? (
                        <span className="text-warn">Awaiting triage</span>
                      )}
                    </span>
                  </TD>
                  <TD>
                    <PriorityBadge priority={ticket.priority} />
                  </TD>
                  <TD>
                    <span className="text-[12.5px]">
                      {ticket.assignee?.full_name ?? (
                        <span className="text-muted">Unassigned</span>
                      )}
                    </span>
                  </TD>
                  <TD>
                    <span className="whitespace-nowrap text-[12.5px] font-medium text-danger num">
                      {formatDuration(overdueHours * 3600000)}
                    </span>
                    <span className="mt-0.5 block text-[11px] text-muted">
                      {ESCALATION_LABELS[level ?? "L1"]}
                    </span>
                  </TD>
                  <TD align="right">
                    <SlaCell ticket={ticket} />
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
      </Panel>

      <Panel
        title="Approaching deadline"
        description="Active tickets due within the next four hours."
        flush
      >
        {dueSoon.error ? (
          <ErrorBlock message={dueSoon.error} onRetry={dueSoon.refetch} />
        ) : dueSoon.loading ? (
          <div className="p-4">
            <LoadingBlock label="Loading due-soon tickets" />
          </div>
        ) : (
          <TicketTable
            tickets={dueSoon.data?.rows ?? []}
            showDepartment
            showAssignee
            emptyTitle="Nothing due soon"
            emptyDescription="No active ticket reaches its deadline in the next four hours."
          />
        )}
      </Panel>
    </>
  );
}
