import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth/session";
import {
  listCategoriesForAdmin,
  listDepartmentsWithCounts,
} from "@/lib/queries/admin";
import { getDepartmentStaff } from "@/lib/queries/tickets";
import { AdminDepartmentDetailView } from "@/react/views/admin/admin-department-detail-view";

export const metadata = { title: "Edit department" };

export default async function AdminDepartmentDetailPage({ params }) {
  const { id } = await params;
  await requireAdmin();

  const [departments, categories, staff] = await Promise.all([
    listDepartmentsWithCounts(),
    listCategoriesForAdmin(),
    getDepartmentStaff(id),
  ]);

  const department = departments.find((row) => row.id === id);
  if (!department) notFound();

  const routedCategories = categories.filter(
    (category) => category.default_department_id === id,
  );

  return (
    <AdminDepartmentDetailView
      department={department}
      routedCategories={routedCategories}
      staff={staff}
    />
  );
}
