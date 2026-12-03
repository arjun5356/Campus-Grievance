import { requireUser } from "@/lib/auth/session";
import { ProfileView } from "@/react/views/profile/profile-view";

export const metadata = { title: "Profile" };

export default async function ProfilePage() {
  const { user, profile } = await requireUser();
  return <ProfileView user={user} profile={profile} />;
}
