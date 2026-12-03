import { requireAdmin } from "@/lib/auth/session";
import {
  listCategoriesForAdmin,
  listDepartmentsWithCounts,
} from "@/lib/queries/admin";
import { AdminDepartmentsView } from "@/react/views/admin/admin-departments-view";

export const metadata = { title: "Departments" };

export default async function AdminDepartmentsPage() {
  await requireAdmin();
  const [departments, categories] = await Promise.all([
    listDepartmentsWithCounts(),
    listCategoriesForAdmin(),
  ]);

  return (
    <AdminDepartmentsView
      departments={departments}
      categories={categories}
    />
  );
}
