import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth/session";
import {
  getProfileById,
  listDepartmentsWithCounts,
} from "@/lib/queries/admin";
import { AdminUserDetailView } from "@/react/views/admin/admin-user-detail-view";

export const metadata = { title: "Edit account" };

export default async function AdminUserDetailPage({ params }) {
  const { id } = await params;
  const { user } = await requireAdmin();
  const [profile, departments] = await Promise.all([
    getProfileById(id),
    listDepartmentsWithCounts(),
  ]);

  if (!profile) notFound();

  return (
    <AdminUserDetailView
      profile={profile}
      departments={departments}
      isSelf={profile.id === user.id}
    />
  );
}
