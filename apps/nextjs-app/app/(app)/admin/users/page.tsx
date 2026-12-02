import Link from "next/link";
import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/session";
import {
  listDepartmentsWithCounts,
  listProfiles,
} from "@/lib/queries/admin";
import { ROLE_LABELS } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import { PageHeader, StatStrip } from "@/components/ui/page-header";
import { Panel } from "@/components/ui/panel";
import { Badge } from "@/components/ui/badge";
import { TBody, TD, TH, THead, TR, Table } from "@/components/ui/table";
import { CreateUserForm } from "@/components/admin/create-user-form";

export const metadata: Metadata = { title: "Users" };

export default async function AdminUsersPage() {
  await requireAdmin();
  const [{ users, emailAvailable }, departments] = await Promise.all([
    listProfiles(),
    listDepartmentsWithCounts(),
  ]);

  const staffCount = users.filter((user) => user.role === "staff").length;
  const adminCount = users.filter((user) => user.role === "admin").length;
  const inactiveCount = users.filter((user) => !user.is_active).length;

  return (
    <>
      <PageHeader
        title="Users"
        description="Every account that can sign in. Students self-register; staff and administrator accounts are created here."
      />

      <StatStrip
        items={[
          { label: "Accounts", value: users.length, hint: "All roles" },
          { label: "Students", value: users.length - staffCount - adminCount, hint: "Self-registered" },
          { label: "Staff", value: staffCount, hint: "Department teams" },
          { label: "Administrators", value: adminCount, hint: "Full access" },
          {
            label: "Inactive",
            value: (
              <span className={inactiveCount > 0 ? "text-danger" : undefined}>
                {inactiveCount}
              </span>
            ),
            hint: "Blocked from all data",
          },
        ]}
      />

      <Panel
        title="Create a staff or administrator account"
        description="Accounts are created confirmed with the password you set. Share it securely; password self-service is not included in this MVP."
      >
        <CreateUserForm departments={departments} />
      </Panel>

      <Panel
        title="All accounts"
        description={
          emailAvailable
            ? "Select an account to change its role, department or status."
            : "Email addresses are hidden because the service-role key is not configured. Role and status changes still work."
        }
        flush
      >
        <Table minWidth="min-w-[820px]">
          <THead>
            <tr>
              <TH>Name</TH>
              <TH>Email</TH>
              <TH>Role</TH>
              <TH>Department</TH>
              <TH>Status</TH>
              <TH align="right">Created</TH>
              <TH align="right">Manage</TH>
            </tr>
          </THead>
          <TBody>
            {users.map((user) => (
              <TR key={user.id}>
                <TD>
                  <Link
                    href={`/admin/users/${user.id}`}
                    className="text-[13px] font-medium text-ink underline-offset-2 hover:underline"
                  >
                    {user.full_name}
                  </Link>
                  {user.roll_number && (
                    <span className="mt-0.5 block font-mono text-[11px] text-muted">
                      {user.roll_number}
                    </span>
                  )}
                </TD>
                <TD>
                  <span className="text-[12.5px] text-muted">
                    {user.email ?? "—"}
                  </span>
                </TD>
                <TD>
                  <Badge tone={user.role === "admin" ? "accent" : "neutral"}>
                    {ROLE_LABELS[user.role]}
                  </Badge>
                </TD>
                <TD>
                  <span className="text-[12.5px]">
                    {user.department?.name ?? (
                      <span className="text-muted">—</span>
                    )}
                  </span>
                </TD>
                <TD>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone={user.is_active ? "positive" : "danger"}>
                      {user.is_active ? "Active" : "Inactive"}
                    </Badge>
                    {user.emailConfirmed === false && (
                      <Badge tone="warn">Unconfirmed</Badge>
                    )}
                  </div>
                </TD>
                <TD align="right">
                  <span className="text-[12px] text-muted">
                    {formatDate(user.created_at)}
                  </span>
                </TD>
                <TD align="right">
                  <Link
                    href={`/admin/users/${user.id}`}
                    prefetch={false}
                    className="text-[12.5px] font-medium text-accent underline-offset-2 hover:underline"
                  >
                    Edit
                  </Link>
                </TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </Panel>
    </>
  );
}
