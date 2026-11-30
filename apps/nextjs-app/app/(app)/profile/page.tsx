import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/session";
import { ROLE_LABELS } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import { PageHeader } from "@/components/ui/page-header";
import { Panel } from "@/components/ui/panel";
import { Badge } from "@/components/ui/badge";
import { ProfileForm } from "@/components/profile/profile-form";

export const metadata: Metadata = { title: "Profile" };

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[130px_minmax(0,1fr)] gap-3 border-b border-line py-2 last:border-0">
      <dt className="text-[12px] text-muted">{label}</dt>
      <dd className="min-w-0 text-[12.5px] text-ink-soft">{value}</dd>
    </div>
  );
}

export default async function ProfilePage() {
  const { user, profile } = await requireUser();

  return (
    <>
      <PageHeader
        title="Profile"
        description="Your account details and the information shown to staff on tickets you report."
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Panel
          title="Personal details"
          description="You can update your name and roll number. Role and department are managed by the facilities office."
        >
          <ProfileForm profile={profile} />
        </Panel>

        <aside className="space-y-4">
          <Panel title="Account">
            <dl>
              <Row label="Email" value={user.email ?? "—"} />
              <Row
                label="Role"
                value={
                  <Badge tone={profile.role === "admin" ? "accent" : "neutral"}>
                    {ROLE_LABELS[profile.role]}
                  </Badge>
                }
              />
              <Row
                label="Department"
                value={
                  profile.department?.name ??
                  (profile.role === "student" ? "Not applicable" : "Unassigned")
                }
              />
              <Row label="Status" value={profile.is_active ? "Active" : "Inactive"} />
              <Row label="Member since" value={formatDate(profile.created_at)} />
            </dl>
          </Panel>

          <Panel title="Account access">
            <p className="text-[12.5px] leading-5 text-ink-soft">
              This application does not offer password self-service. Ask the
              facilities office to reset your password from the Supabase
              dashboard, then sign in with the new one.
            </p>
          </Panel>
        </aside>
      </div>
    </>
  );
}
