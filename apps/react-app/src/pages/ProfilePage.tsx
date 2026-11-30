import { useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Field,
  Input,
  PageHeader,
  Panel,
} from "@/components/common/ui";
import { useAuth } from "@/context/auth-context";
import { usePageTitle } from "@/hooks/usePageTitle";
import { updateProfile } from "@/services/profile";
import { ROLE_LABELS } from "@/utils/constants";
import { formatDate } from "@/utils/format";
import { fieldErrors, profileSchema } from "@/utils/validation";

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[130px_minmax(0,1fr)] gap-3 border-b border-line py-2 last:border-0">
      <dt className="text-[12px] text-muted">{label}</dt>
      <dd className="min-w-0 text-[12.5px] text-ink-soft">{value}</dd>
    </div>
  );
}

export default function ProfilePage() {
  usePageTitle("Profile");
  const { user, profile, refreshProfile } = useAuth();
  const [fullName, setFullName] = useState(profile?.full_name ?? "");
  const [rollNumber, setRollNumber] = useState(profile?.roll_number ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  if (!profile || !user) return null;

  const profileId = profile.id;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setErrors({});

    const parsed = profileSchema.safeParse({
      full_name: fullName,
      roll_number: rollNumber,
    });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }

    setPending(true);
    try {
      await updateProfile({
        userId: profileId,
        fullName: parsed.data.full_name,
        rollNumber: parsed.data.roll_number,
      });
      await refreshProfile();
      setNotice("Profile updated.");
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not save the profile.",
      );
    } finally {
      setPending(false);
    }
  }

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
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && <Alert>{error}</Alert>}
            {notice && <Alert tone="success">{notice}</Alert>}

            <Field
              label="Full name"
              htmlFor="full_name"
              required
              error={errors.full_name}
            >
              <Input
                id="full_name"
                maxLength={80}
                autoComplete="name"
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                required
              />
            </Field>

            <Field
              label="Roll number"
              htmlFor="roll_number"
              hint="Used by staff to identify you when resolving a ticket."
              error={errors.roll_number}
            >
              <Input
                id="roll_number"
                maxLength={30}
                placeholder="e.g. 22CS1042"
                value={rollNumber}
                onChange={(event) => setRollNumber(event.target.value)}
              />
            </Field>

            <Button type="submit" variant="primary" disabled={pending}>
              {pending ? "Saving…" : "Save changes"}
            </Button>
          </form>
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
