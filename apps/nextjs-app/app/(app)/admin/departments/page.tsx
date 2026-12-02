import Link from "next/link";
import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/session";
import {
  listCategoriesForAdmin,
  listDepartmentsWithCounts,
} from "@/lib/queries/admin";
import { PageHeader, StatStrip } from "@/components/ui/page-header";
import { Panel } from "@/components/ui/panel";
import { Badge } from "@/components/ui/badge";
import { TBody, TD, TH, THead, TR, Table } from "@/components/ui/table";
import { DepartmentForm } from "@/components/admin/department-form";
import { CategoryRoutingForm } from "@/components/admin/category-routing-form";
import type { Category } from "@/lib/types";

export const metadata: Metadata = { title: "Departments" };

export default async function AdminDepartmentsPage() {
  await requireAdmin();
  const [departments, categories] = await Promise.all([
    listDepartmentsWithCounts(),
    listCategoriesForAdmin(),
  ]);

  const categoryRows = categories as unknown as Category[];
  const activeDepartments = departments.filter((d) => d.is_active);
  const unmapped = categoryRows.filter((c) => !c.default_department_id);

  return (
    <>
      <PageHeader
        title="Departments and routing"
        description="Departments own ticket queues. Each category routes new tickets to a default department; unmapped categories wait for administrative triage."
      />

      <StatStrip
        items={[
          { label: "Departments", value: departments.length, hint: `${activeDepartments.length} active` },
          {
            label: "Staff assigned",
            value: departments.reduce((sum, d) => sum + d.staff_count, 0),
            hint: "Active staff accounts",
          },
          {
            label: "Ticket categories",
            value: categoryRows.length,
            hint: `${categoryRows.filter((c) => c.is_active).length} active`,
          },
          {
            label: "Awaiting triage",
            value: (
              <span className={unmapped.length > 0 ? "text-warn" : undefined}>
                {unmapped.length}
              </span>
            ),
            hint: "Categories without a department",
          },
        ]}
      />

      <Panel title="Add a department" description="New departments can receive routed categories immediately.">
        <DepartmentForm />
      </Panel>

      <Panel
        title="Departments"
        description="Staff counts include active accounts only."
        flush
      >
        <Table minWidth="min-w-[760px]">
          <THead>
            <tr>
              <TH>Code</TH>
              <TH>Department</TH>
              <TH align="right">Staff</TH>
              <TH>Status</TH>
              <TH align="right">Order</TH>
              <TH align="right">Manage</TH>
            </tr>
          </THead>
          <TBody>
            {departments.map((department) => (
              <TR key={department.id}>
                <TD>
                  <span className="font-mono text-[11.5px] text-muted">
                    {department.code}
                  </span>
                </TD>
                <TD>
                  <Link
                    href={`/admin/departments/${department.id}`}
                    prefetch={false}
                    className="text-[13px] font-medium text-ink underline-offset-2 hover:underline"
                  >
                    {department.name}
                  </Link>
                  {department.description && (
                    <span className="mt-0.5 block max-w-md text-[11.5px] leading-4 text-muted">
                      {department.description}
                    </span>
                  )}
                </TD>
                <TD align="right">{department.staff_count}</TD>
                <TD>
                  <Badge tone={department.is_active ? "positive" : "neutral"}>
                    {department.is_active ? "Active" : "Inactive"}
                  </Badge>
                </TD>
                <TD align="right">{department.sort_order}</TD>
                <TD align="right">
                  <Link
                    href={`/admin/departments/${department.id}`}
                    prefetch={false}
                    className="text-[12.5px] font-medium text-accent underline-offset-2 hover:underline"
                  >
                    Edit
                  </Link>
                </TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </Panel>

      <Panel
        title="Category routing"
        description="Changing a route affects new tickets only. Existing tickets keep their department so history is preserved."
        flush
      >
        <Table minWidth="min-w-[680px]">
          <THead>
            <tr>
              <TH>Category</TH>
              <TH>Routes to</TH>
              <TH align="right">Status</TH>
            </tr>
          </THead>
          <TBody>
            {categoryRows.map((category) => (
              <TR key={category.id}>
                <TD>
                  <span className="text-[13px] font-medium text-ink">
                    {category.name}
                  </span>
                  <span className="mt-0.5 block font-mono text-[11px] text-muted">
                    {category.slug}
                  </span>
                </TD>
                <TD>
                  <CategoryRoutingForm
                    categoryId={category.id}
                    defaultDepartmentId={category.default_department_id}
                    isActive={category.is_active}
                    departments={departments}
                  />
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
      </Panel>
    </>
  );
}
