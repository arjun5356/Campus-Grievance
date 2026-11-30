import { Link } from "react-router-dom";
import {
  Alert,
  Badge,
  ErrorBlock,
  LoadingBlock,
  PageHeader,
  Panel,
  StatStrip,
} from "@/components/common/ui";
import { Table, TBody, TD, TH, THead, TR } from "@/components/common/table";
import { useAdminUsers } from "@/hooks/queries";
import { usePageTitle } from "@/hooks/usePageTitle";
import { ROLE_LABELS } from "@/utils/constants";
import { formatDate } from "@/utils/format";

export default function AdminUsersPage() {
  usePageTitle("Users");
  const users = useAdminUsers();

  const rows = users.data ?? [];
  const staffCount = rows.filter((user) => user.role === "staff").length;
  const adminCount = rows.filter((user) => user.role === "admin").length;
  const inactiveCount = rows.filter((user) => !user.is_active).length;

  return (
    <>
      <PageHeader
        title="Users"
        description="Every account that can sign in. Students self-register; staff and administrator accounts are created by the facilities office."
      />

      <StatStrip
        items={[
          { label: "Accounts", value: rows.length, hint: "All roles" },
          {
            label: "Students",
            value: rows.length - staffCount - adminCount,
            hint: "Self-registered",
          },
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

      <Alert tone="info">
        Account creation stays server-side. Create staff and administrator
        accounts with the Next.js admin console or the documented seed script so
        the service-role key is never shipped to a browser.
      </Alert>

      <Panel
        title="All accounts"
        description="Select an account to change its role, department or status. Email addresses are not readable through the public API and are managed in Supabase Auth."
        flush
      >
        {users.error ? (
          <ErrorBlock message={users.error} onRetry={users.refetch} />
        ) : users.loading ? (
          <div className="p-4">
            <LoadingBlock label="Loading accounts" />
          </div>
        ) : (
          <Table minWidth="min-w-[820px]">
            <THead>
              <tr>
                <TH>Name</TH>
                <TH>Role</TH>
                <TH>Department</TH>
                <TH>Status</TH>
                <TH align="right">Created</TH>
                <TH align="right">Manage</TH>
              </tr>
            </THead>
            <TBody>
              {rows.map((user) => (
                <TR key={user.id}>
                  <TD>
                    <Link
                      to={`/admin/users/${user.id}`}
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
                    <Badge tone={user.is_active ? "positive" : "danger"}>
                      {user.is_active ? "Active" : "Inactive"}
                    </Badge>
                  </TD>
                  <TD align="right">
                    <span className="text-[12px] text-muted">
                      {formatDate(user.created_at)}
                    </span>
                  </TD>
                  <TD align="right">
                    <Link
                      to={`/admin/users/${user.id}`}
                      className="text-[12.5px] font-medium text-accent underline-offset-2 hover:underline"
                    >
                      Edit
                    </Link>
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
      </Panel>
    </>
  );
}
