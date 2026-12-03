import { requireAdmin } from "@/lib/auth/session";
import {
  listDepartmentsWithCounts,
  listProfiles,
} from "@/lib/queries/admin";
import { AdminUsersView } from "@/react/views/admin/admin-users-view";

export const metadata = { title: "Users" };

export default async function AdminUsersPage() {
  await requireAdmin();
  const [{ users, emailAvailable }, departments] = await Promise.all([
    listProfiles(),
    listDepartmentsWithCounts(),
  ]);

  return (
    <AdminUsersView
      users={users}
      emailAvailable={emailAvailable}
      departments={departments}
    />
  );
}
