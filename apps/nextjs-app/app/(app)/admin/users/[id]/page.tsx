import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/lib/auth/session";
import {
  getProfileById,
  listDepartmentsWithCounts,
} from "@/lib/queries/admin";
import { ROLE_LABELS } from "@/lib/constants";
import { formatDate, formatDateTime } from "@/lib/format";
import { PageHeader } from "@/components/ui/page-header";
import { Panel } from "@/components/ui/panel";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/empty-state";
import { UserEditForm } from "@/components/admin/user-edit-form";

export const metadata: Metadata = { title: "Edit account" };

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[110px_minmax(0,1fr)] gap-3 border-b border-line py-2 last:border-0">
      <dt className="text-[12px] text-muted">{label}</dt>
      <dd className="min-w-0 text-[12.5px] text-ink-soft">{value}</dd>
    </div>
  );
}

export default async function AdminUserDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { user } = await requireAdmin();
  const [profile, departments] = await Promise.all([
    getProfileById(id),
    listDepartmentsWithCounts(),
  ]);

  if (!profile) notFound();

  const isSelf = profile.id === user.id;

  return (
    <>
      <div>
        <Link
          href="/admin/users"
          className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-muted hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to users
        </Link>
      </div>

      <PageHeader
        title={profile.full_name}
        description={profile.email ?? "Email address unavailable"}
        meta={
          <>
            <Badge tone={profile.role === "admin" ? "accent" : "neutral"}>
              {ROLE_LABELS[profile.role]}
            </Badge>
            <Badge tone={profile.is_active ? "positive" : "danger"}>
              {profile.is_active ? "Active" : "Inactive"}
            </Badge>
            {isSelf && <Badge tone="warn">Your account</Badge>}
          </>
        }
      />

      {isSelf && (
        <Alert tone="info">
          You are editing your own account. The system prevents you from
          removing your own administrator access or deactivating yourself.
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Panel
          title="Access and role"
          description="Changes take effect immediately. Deactivated accounts lose all data access through row level security."
        >
          <UserEditForm
            profile={profile}
            departments={departments}
            isSelf={isSelf}
          />
        </Panel>

        <aside className="space-y-4">
          <Panel title="Account record">
            <dl>
              <Row label="Email" value={profile.email ?? "—"} />
              <Row
                label="Role"
                value={ROLE_LABELS[profile.role]}
              />
              <Row
                label="Department"
                value={profile.department?.name ?? "—"}
              />
              <Row label="Roll number" value={profile.roll_number ?? "—"} />
              <Row
                label="Status"
                value={profile.is_active ? "Active" : "Inactive"}
              />
              <Row label="Created" value={formatDateTime(profile.created_at)} />
              <Row label="Last updated" value={formatDate(profile.updated_at)} />
            </dl>
          </Panel>

          <Panel title="What this affects">
            <ul className="space-y-2 text-[12.5px] leading-5 text-ink-soft">
              <li>
                <span className="font-medium text-ink">Students</span> see only
                tickets they created and their own network reports.
              </li>
              <li>
                <span className="font-medium text-ink">Staff</span> see and
                update tickets for their own department only.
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
