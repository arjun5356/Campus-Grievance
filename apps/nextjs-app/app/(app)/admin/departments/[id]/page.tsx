import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/lib/auth/session";
import {
  listCategoriesForAdmin,
  listDepartmentsWithCounts,
} from "@/lib/queries/admin";
import { getDepartmentStaff } from "@/lib/queries/tickets";
import { PageHeader } from "@/components/ui/page-header";
import { Panel } from "@/components/ui/panel";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { TBody, TD, TH, THead, TR, Table } from "@/components/ui/table";
import { DepartmentForm } from "@/components/admin/department-form";
import type { Category } from "@/lib/types";

export const metadata: Metadata = { title: "Edit department" };

export default async function AdminDepartmentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requireAdmin();

  const [departments, categories, staff] = await Promise.all([
    listDepartmentsWithCounts(),
    listCategoriesForAdmin(),
    getDepartmentStaff(id),
  ]);

  const department = departments.find((row) => row.id === id);
  if (!department) notFound();

  const routedCategories = (categories as unknown as Category[]).filter(
    (category) => category.default_department_id === id,
  );

  return (
    <>
      <div>
        <Link
          href="/admin/departments"
          className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-muted hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to departments
        </Link>
      </div>

      <PageHeader
        title={department.name}
        description={`Department code ${department.code} · ${department.staff_count} active staff`}
        meta={
          <Badge tone={department.is_active ? "positive" : "neutral"}>
            {department.is_active ? "Active" : "Inactive"}
          </Badge>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          <Panel
            title="Department details"
            description="Inactive departments cannot be selected for new routing, but existing tickets stay attached."
          >
            <DepartmentForm department={department} />
          </Panel>

          <Panel
            title="Routed categories"
            description="New tickets in these categories are assigned to this department."
            flush
          >
            {routedCategories.length === 0 ? (
              <EmptyState
                title="No categories routed here"
                description="Set a default department for a category from the departments overview."
              />
            ) : (
              <Table minWidth="min-w-[480px]">
                <THead>
                  <tr>
                    <TH>Category</TH>
                    <TH>Slug</TH>
                    <TH align="right">Status</TH>
                  </tr>
                </THead>
                <TBody>
                  {routedCategories.map((category) => (
                    <TR key={category.id}>
                      <TD>
                        <span className="text-[13px] font-medium text-ink">
                          {category.name}
                        </span>
                      </TD>
                      <TD>
                        <span className="font-mono text-[11.5px] text-muted">
                          {category.slug}
                        </span>
                      </TD>
                      <TD align="right">
                        <Badge tone={category.is_active ? "positive" : "neutral"}>
                          {category.is_active ? "Active" : "Hidden"}
                        </Badge>
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            )}
          </Panel>
        </div>

        <aside className="space-y-4">
          <Panel
            title="Department staff"
            description="Active accounts that can see this department's tickets."
            flush
          >
            {staff.length === 0 ? (
              <EmptyState
                title="No active staff"
                description="Create a staff account and assign it to this department."
              />
            ) : (
              <ul className="divide-y divide-line">
                {staff.map((member) => (
                  <li
                    key={member.id}
                    className="flex items-center justify-between gap-3 px-4 py-2.5"
                  >
                    <span className="truncate text-[12.5px] text-ink-soft">
                      {member.full_name}
                    </span>
                    <Link
                      href={`/admin/users/${member.id}`}
                      className="shrink-0 text-[12px] font-medium text-accent underline-offset-2 hover:underline"
                    >
                      Manage
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Routing behaviour">
            <p className="text-[12.5px] leading-5 text-ink-soft">
              When a student submits a ticket, the category&apos;s default
              department is copied onto the ticket and the SLA deadline is
              snapshotted at the same time. Administrators can still move a
              ticket between departments from the ticket page.
            </p>
          </Panel>
        </aside>
      </div>
    </>
  );
}
