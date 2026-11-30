import { useState } from "react";
import { Link } from "react-router-dom";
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
  Select,
  StatStrip,
  Textarea,
} from "@/components/common/ui";
import { Table, TBody, TD, TH, THead, TR } from "@/components/common/table";
import {
  useAdminCategories,
  useDepartmentsWithCounts,
} from "@/hooks/queries";
import { usePageTitle } from "@/hooks/usePageTitle";
import { saveCategoryRouting, saveDepartment } from "@/services/admin";
import { fieldErrors, departmentSchema } from "@/utils/validation";
import type { Category, Department } from "@/types";

function DepartmentCreateForm({ onSaved }: { onSaved: () => void }) {
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [isActive, setIsActive] = useState(true);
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
      setCode("");
      setName("");
      setDescription("");
      setIsActive(true);
      setNotice("Department created.");
      onSaved();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not create the department.",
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
            placeholder="EST"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            required
          />
        </Field>

        <Field
          label="Name"
          htmlFor="name"
          required
          error={errors.name}
        >
          <Input
            id="name"
            maxLength={80}
            placeholder="Estates and maintenance"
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
        {pending ? "Creating…" : "Add department"}
      </Button>
    </form>
  );
}

function RoutingRow({
  category,
  departments,
  onSaved,
}: {
  category: Category;
  departments: Department[];
  onSaved: () => void;
}) {
  const [departmentId, setDepartmentId] = useState(
    category.default_department_id ?? "",
  );
  const [isActive, setIsActive] = useState(category.is_active);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave() {
    setError(null);
    setPending(true);
    try {
      await saveCategoryRouting({
        id: category.id,
        default_department_id: departmentId || null,
        is_active: isActive,
      });
      onSaved();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not save the route.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <TR>
      <TD>
        <span className="text-[13px] font-medium text-ink">{category.name}</span>
        <span className="mt-0.5 block font-mono text-[11px] text-muted">
          {category.slug}
        </span>
        {error && (
          <span className="mt-1 block text-[11px] text-danger">{error}</span>
        )}
      </TD>
      <TD>
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={departmentId}
            onChange={(event) => setDepartmentId(event.target.value)}
            aria-label={`Default department for ${category.name}`}
            className="h-8 w-48 py-0 text-[12.5px]"
          >
            <option value="">Awaiting triage</option>
            {departments
              .filter((department) => department.is_active)
              .map((department) => (
                <option key={department.id} value={department.id}>
                  {department.name}
                </option>
              ))}
          </Select>
          <label className="flex items-center gap-1.5 text-[12px] text-muted">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(event) => setIsActive(event.target.checked)}
              className="h-3.5 w-3.5 accent-accent"
            />
            Active
          </label>
          <Button size="sm" onClick={handleSave} disabled={pending}>
            {pending ? "Saving…" : "Save"}
          </Button>
        </div>
      </TD>
      <TD align="right">
        <Badge tone={category.is_active ? "positive" : "neutral"}>
          {category.is_active ? "Active" : "Hidden"}
        </Badge>
      </TD>
    </TR>
  );
}

export default function AdminDepartmentsPage() {
  usePageTitle("Departments");
  const departments = useDepartmentsWithCounts();
  const categories = useAdminCategories();

  const rows = departments.data ?? [];
  const categoryRows = categories.data ?? [];
  const activeDepartments = rows.filter((department) => department.is_active);
  const unmapped = categoryRows.filter((category) => !category.default_department_id);

  function refresh() {
    departments.refetch();
    categories.refetch();
  }

  return (
    <>
      <PageHeader
        title="Departments and routing"
        description="Departments own ticket queues. Each category routes new tickets to a default department; unmapped categories wait for administrative triage."
      />

      <StatStrip
        items={[
          {
            label: "Departments",
            value: rows.length,
            hint: `${activeDepartments.length} active`,
          },
          {
            label: "Staff assigned",
            value: rows.reduce((sum, department) => sum + department.staff_count, 0),
            hint: "Active staff accounts",
          },
          {
            label: "Ticket categories",
            value: categoryRows.length,
            hint: `${categoryRows.filter((category) => category.is_active).length} active`,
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

      <Panel
        title="Add a department"
        description="New departments can receive routed categories immediately."
      >
        <DepartmentCreateForm onSaved={refresh} />
      </Panel>

      <Panel
        title="Departments"
        description="Staff counts include active accounts only."
        flush
      >
        {departments.error ? (
          <ErrorBlock message={departments.error} onRetry={departments.refetch} />
        ) : departments.loading ? (
          <div className="p-4">
            <LoadingBlock label="Loading departments" />
          </div>
        ) : (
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
              {rows.map((department) => (
                <TR key={department.id}>
                  <TD>
                    <span className="font-mono text-[11.5px] text-muted">
                      {department.code}
                    </span>
                  </TD>
                  <TD>
                    <Link
                      to={`/admin/departments/${department.id}`}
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
                      to={`/admin/departments/${department.id}`}
                      className="text-[12.5px] font-medium text-accent underline-offset-2 hover:underline"
                    >
                      Edit
                    </Link>
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
      </Panel>

      <Panel
        title="Category routing"
        description="Changing a route affects new tickets only. Existing tickets keep their department so history is preserved."
        flush
      >
        {categories.error ? (
          <ErrorBlock message={categories.error} onRetry={categories.refetch} />
        ) : categories.loading ? (
          <div className="p-4">
            <LoadingBlock label="Loading categories" />
          </div>
        ) : categoryRows.length === 0 ? (
          <EmptyState title="No categories configured" />
        ) : (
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
                <RoutingRow
                  key={category.id}
                  category={category}
                  departments={rows}
                  onSaved={refresh}
                />
              ))}
            </TBody>
          </Table>
        )}
      </Panel>
    </>
  );
}
