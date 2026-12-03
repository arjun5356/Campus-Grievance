import { requireAdmin } from "@/lib/auth/session";
import {
  listCategoriesForAdmin,
  listSlaPolicies,
} from "@/lib/queries/admin";
import { AdminSlaView } from "@/react/views/admin/admin-sla-view";

export const metadata = { title: "SLA policies" };

export default async function AdminSlaPage() {
  await requireAdmin();
  const [categories, policies] = await Promise.all([
    listCategoriesForAdmin(),
    listSlaPolicies(),
  ]);

  return (
    <AdminSlaView
      categories={categories}
      policies={policies}
    />
  );
}
