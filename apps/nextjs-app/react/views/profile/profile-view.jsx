import { ROLE_LABELS } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import { PageHeader } from "@/react/components/ui/page-header";
import { DetailRow, Panel } from "@/react/components/ui/panel";
import { Badge } from "@/react/components/ui/badge";
import { ProfileForm } from "@/react/components/profile/profile-form";
import { ResetPasswordForm } from "@/react/components/auth/reset-password-form";

export function ProfileView({ user, profile }) {
  return (
    <>
      <PageHeader
        title="Profile"
        description="Your account details and the information shown to staff on tickets you report."
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          <Panel
            title="Personal details"
            description="You can update your name and roll number. Role and department are managed by the facilities office."
          >
            <ProfileForm profile={profile} />
          </Panel>

          <Panel
            title="Change password"
            description="Choose a new password of at least 8 characters for signing in."
          >
            <ResetPasswordForm mode="profile" />
          </Panel>
        </div>

        <aside className="space-y-4">
          <Panel title="Account">
            <dl>
              <DetailRow label="Email">{user.email ?? "—"}</DetailRow>
              <DetailRow label="Role">
                <Badge tone={profile.role === "admin" ? "accent" : "neutral"}>
                  {ROLE_LABELS[profile.role]}
                </Badge>
              </DetailRow>
              <DetailRow label="Department">
                {profile.department?.name ??
                  (profile.role === "student" ? "Not applicable" : "Unassigned")}
              </DetailRow>
              <DetailRow label="Status">
                {profile.is_active ? "Active" : "Inactive"}
              </DetailRow>
              <DetailRow label="Member since">
                {formatDate(profile.created_at)}
              </DetailRow>
            </dl>
          </Panel>

          <Panel title="Account recovery">
            <p className="text-[12.5px] leading-5 text-ink-soft">
              If you forget your password while signed out, use the Forgot
              password link on the sign-in screen to receive a recovery email, or
              contact the facilities office for help.
            </p>
          </Panel>
        </aside>
      </div>
    </>
  );
}
