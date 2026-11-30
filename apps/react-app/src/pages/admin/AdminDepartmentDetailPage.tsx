import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import {
  Alert,
  Badge,
  Button,
  EmptyState,
  ErrorBlock,
  Field,
  Input,
  LoadingBlock,
  PageHeader,
  Panel,
  Textarea,
} from "@/components/common/ui";
import { Table, TBody, TD, TH, THead, TR } from "@/components/common/table";
import {
  useAdminCategories,
  useDepartmentStaff,
  useDepartmentsWithCounts,
} from "@/hooks/queries";
import { usePageTitle } from "@/hooks/usePageTitle";
import { saveDepartment } from "@/services/admin";
import { departmentSchema, fieldErrors } from "@/utils/validation";
import type { Department } from "@/types";

function DepartmentEditForm({
  department,
  onSaved,
}: {
  department: Department;
  onSaved: () => void;
}) {
  const [code, setCode] = useState(department.code);
  const [name, setName] = useState(department.name);
  const [description, setDescription] = useState(department.description ?? "");
  const [isActive, setIsActive] = useState(department.is_active);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setErrors({});

    const parsed = departmentSchema.safeParse({
      id: department.id,
      code,
      name,
      description,
      is_active: isActive,
    });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }

    setPending(true);
    try {
      await saveDepartment(parsed.data);
      setNotice("Department updated.");
      onSaved();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not save the department.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && <Alert>{error}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}

      <div className="grid gap-4 sm:grid-cols-[120px_minmax(0,1fr)]">
        <Field
          label="Code"
          htmlFor="code"
          required
          hint="2–8 letters."
          error={errors.code}
        >
          <Input
            id="code"
            maxLength={8}
            value={code}
            onChange={(event) => setCode(event.target.value)}
            required
          />
        </Field>

        <Field label="Name" htmlFor="name" required error={errors.name}>
          <Input
            id="name"
            maxLength={80}
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
          />
        </Field>
      </div>

      <Field
        label="Description"
        htmlFor="description"
        hint="Optional. Shown to administrators when routing tickets."
        error={errors.description}
      >
        <Textarea
          id="description"
          rows={2}
          maxLength={120}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
      </Field>

      <label className="flex items-center gap-2 text-[12.5px] text-ink-soft">
        <input
          type="checkbox"
          checked={isActive}
          onChange={(event) => setIsActive(event.target.checked)}
          className="h-3.5 w-3.5 accent-accent"
        />
        Active — available for new routing
      </label>

      <Button type="submit" variant="primary" disabled={pending}>
        {pending ? "Saving…" : "Save changes"}
      </Button>
    </form>
  );
}

export default function AdminDepartmentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const departments = useDepartmentsWithCounts();
  const categories = useAdminCategories();
  const staff = useDepartmentStaff(id);

  const department = (departments.data ?? []).find((row) => row.id === id);

  usePageTitle(department?.name ?? "Edit department");

  if (departments.error) {
    return <ErrorBlock message={departments.error} onRetry={departments.refetch} />;
  }

  if (departments.loading) {
    return <LoadingBlock label="Loading department" />;
  }

  if (!department) {
    return <EmptyState title="Department not found" />;
  }

  const routedCategories = (categories.data ?? []).filter(
    (category) => category.default_department_id === department.id,
  );

  return (
    <>
      <div>
        <Link
          to="/admin/departments"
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
            <DepartmentEditForm
              key={`${department.id}-${department.code}-${department.name}`}
              department={department}
              onSaved={departments.refetch}
            />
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
            {staff.loading ? (
              <div className="p-4">
                <LoadingBlock label="Loading staff" />
              </div>
            ) : (staff.data ?? []).length === 0 ? (
              <EmptyState
                title="No active staff"
                description="Create a staff account and assign it to this department."
              />
            ) : (
              <ul className="divide-y divide-line">
                {(staff.data ?? []).map((member) => (
                  <li
                    key={member.id}
                    className="flex items-center justify-between gap-3 px-4 py-2.5"
                  >
                    <span className="truncate text-[12.5px] text-ink-soft">
                      {member.full_name}
                    </span>
                    <Link
                      to={`/admin/users/${member.id}`}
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
              When a student submits a ticket, the category's default department
              is copied onto the ticket and the SLA deadline is snapshotted at the
              same time. Administrators can still move a ticket between
              departments from the ticket page.
            </p>
          </Panel>
        </aside>
      </div>
    </>
  );
}
