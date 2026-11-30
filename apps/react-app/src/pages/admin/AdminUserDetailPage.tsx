import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import {
  Alert,
  Badge,
  Button,
  ErrorBlock,
  Field,
  LoadingBlock,
  PageHeader,
  Panel,
  Select,
} from "@/components/common/ui";
import { useAuth } from "@/context/auth-context";
import { useAdminUser, useDepartmentsWithCounts } from "@/hooks/queries";
import { usePageTitle } from "@/hooks/usePageTitle";
import { updateManagedUser } from "@/services/admin";
import { ROLE_LABELS } from "@/utils/constants";
import { formatDate, formatDateTime } from "@/utils/format";
import type { AdminUserRow, UserRole } from "@/types";

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[110px_minmax(0,1fr)] gap-3 border-b border-line py-2 last:border-0">
      <dt className="text-[12px] text-muted">{label}</dt>
      <dd className="min-w-0 text-[12.5px] text-ink-soft">{value}</dd>
    </div>
  );
}

function UserAccessForm({
  record,
  isSelf,
  onSaved,
}: {
  record: AdminUserRow;
  isSelf: boolean;
  onSaved: () => void;
}) {
  const departments = useDepartmentsWithCounts();
  const [role, setRole] = useState<UserRole>(record.role);
  const [departmentId, setDepartmentId] = useState(record.department_id ?? "");
  const [isActive, setIsActive] = useState(record.is_active);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);

    if (role === "staff" && !departmentId) {
      setError("Department staff must belong to a department.");
      return;
    }

    setPending(true);
    try {
      await updateManagedUser({
        profileId: record.id,
        role,
        departmentId: role === "staff" ? departmentId : null,
        isActive,
      });
      setNotice("Account updated.");
      onSaved();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not update the account.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && <Alert>{error}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Role"
          htmlFor="role"
          required
          hint={isSelf ? "You cannot demote your own account." : undefined}
        >
          <Select
            id="role"
            value={role}
            onChange={(event) => setRole(event.target.value as UserRole)}
          >
            <option value="student">Student</option>
            <option value="staff">Department staff</option>
            <option value="admin">Administrator</option>
          </Select>
        </Field>

        <Field
          label="Account status"
          htmlFor="is_active"
          hint={
            isSelf
              ? "You cannot deactivate your own account."
              : "Inactive accounts cannot sign in or read any data."
          }
        >
          <Select
            id="is_active"
            value={isActive ? "true" : "false"}
            onChange={(event) => setIsActive(event.target.value === "true")}
          >
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </Select>
        </Field>
      </div>

      <Field
        label="Department"
        htmlFor="department_id"
        required={role === "staff"}
        hint="Students and administrators do not belong to a department."
      >
        <Select
          id="department_id"
          value={departmentId}
          onChange={(event) => setDepartmentId(event.target.value)}
          disabled={role !== "staff"}
          required={role === "staff"}
        >
          <option value="">No department</option>
          {(departments.data ?? [])
            .filter((department) => department.is_active)
            .map((department) => (
              <option key={department.id} value={department.id}>
                {department.name}
              </option>
            ))}
        </Select>
      </Field>

      <Button type="submit" variant="primary" disabled={pending}>
        {pending ? "Saving…" : "Save changes"}
      </Button>
    </form>
  );
}

export default function AdminUserDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const profile = useAdminUser(id);

  usePageTitle(profile.data?.full_name ?? "Edit account");

  if (profile.error) {
    return <ErrorBlock message={profile.error} onRetry={profile.refetch} />;
  }

  if (profile.loading || !profile.data) {
    return <LoadingBlock label="Loading account" />;
  }

  const record = profile.data;
  const isSelf = record.id === user?.id;

  return (
    <>
      <div>
        <Link
          to="/admin/users"
          className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-muted hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to users
        </Link>
      </div>

      <PageHeader
        title={record.full_name}
        description={record.roll_number ?? "No roll number on file"}
        meta={
          <>
            <Badge tone={record.role === "admin" ? "accent" : "neutral"}>
              {ROLE_LABELS[record.role]}
            </Badge>
            <Badge tone={record.is_active ? "positive" : "danger"}>
              {record.is_active ? "Active" : "Inactive"}
            </Badge>
            {isSelf && <Badge tone="warn">Your account</Badge>}
          </>
        }
      />

      {isSelf && (
        <Alert tone="info">
          You are editing your own account. The system prevents you from removing
          your own administrator access or deactivating yourself.
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Panel
          title="Access and role"
          description="Changes take effect immediately. Deactivated accounts lose all data access through row level security."
        >
          <UserAccessForm
            key={`${record.id}-${record.role}-${record.department_id ?? "none"}-${record.is_active}`}
            record={record}
            isSelf={isSelf}
            onSaved={profile.refetch}
          />
        </Panel>

        <aside className="space-y-4">
          <Panel title="Account record">
            <dl>
              <Row label="Role" value={ROLE_LABELS[record.role]} />
              <Row label="Department" value={record.department?.name ?? "—"} />
              <Row label="Roll number" value={record.roll_number ?? "—"} />
              <Row label="Status" value={record.is_active ? "Active" : "Inactive"} />
              <Row label="Created" value={formatDateTime(record.created_at)} />
              <Row label="Last updated" value={formatDate(record.updated_at)} />
            </dl>
          </Panel>

          <Panel title="What this affects">
            <ul className="space-y-2 text-[12.5px] leading-5 text-ink-soft">
              <li>
                <span className="font-medium text-ink">Students</span> see only
                tickets they created and their own network reports.
              </li>
              <li>
                <span className="font-medium text-ink">Staff</span> see and update
                tickets for their own department only.
              </li>
              <li>
                <span className="font-medium text-ink">Administrators</span> see
                everything and manage routing, departments and accounts.
              </li>
            </ul>
          </Panel>
        </aside>
      </div>
    </>
  );
}
