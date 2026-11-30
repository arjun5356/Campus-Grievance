# 5. Forms and validation

In the Next.js app, forms use React 19's `useActionState` and `useFormStatus`
with Next.js Server Actions instead of client-side `fetch` handlers. Every
mutation follows the same flow:

1. the user submits a `<form action={action}>` with native `name` attributes;
2. the Server Action re-authenticates (`requireUser()` or `requireAdmin()`);
3. `FormData` is extracted with helpers and validated with Zod;
4. validation issues map to `ActionState` (`error`, `success`, `fieldErrors`);
5. database writes run on the server and map errors with `describeDbError()`;
6. `revalidatePath()` updates server-rendered views, or `redirect()` navigates.

## Schemas and `FormData` helpers

`lib/validation/schemas.ts` defines one Zod schema per form, matching the
database check constraints exactly:

- `ticketSchema` — `title` (5–150), `description` (15–5000), `category_id`
  (UUID), `location_id` (UUID), `location_detail` (`optionalText`), `priority`
- `commentSchema` — `body` (1–5000), `is_internal` (boolean)
- `resolutionSchema` — `resolution_note` (10–2000)
- `measurementSchema` — `location_id`, `location_detail`, `connection_type`,
  `issue_type`, `download_mbps`, `upload_mbps`, `latency_ms`, `packet_loss_pct`,
  `description`
- `profileSchema` — `full_name` (2–80), `roll_number` (optional, max 30)
- `loginSchema` & `registerSchema`
- `adminUserSchema` & `adminUserUpdateSchema`
- `departmentSchema` & `categorySchema`

### `optionalText` and `optionalUuid`

HTML forms submit `""` for empty inputs and unselected `<select>` elements.
Two helpers normalize empty strings before or after validation:

```ts
const optionalText = z
  .string()
  .trim()
  .max(120)
  .optional()
  .transform((value) => (value ? value : null));

const optionalUuid = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? null : value),
  z.uuid().nullable(),
);
```

`optionalUuid` lets administrator accounts save without a `department_id`,
even when an empty string is submitted.

### Reading `FormData` safely

`lib/validation/form.ts` avoids `formData.get(...) as string` casts:

```ts
export function formString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export function formBoolean(formData: FormData, key: string): boolean {
  const value = formData.get(key);
  return value === "on" || value === "true" || value === "1";
}
```

`formBoolean` handles both HTML checkboxes (which send `"on"` when checked and
are omitted when unchecked) and explicit `"true"`/`"false"` select values.

### Mapping errors to fields

```ts
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const result: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "form";
    if (!result[key]) result[key] = issue.message;
  }
  return result;
}
```

The first issue per field wins. `ActionState` in `lib/types.ts` carries that
map back to the client form:

```ts
export type ActionState = {
  error?: string;
  success?: string;
  fieldErrors?: Record<string, string>;
} | null;
```

## `ActionForm` and `SubmitButton`

For single-purpose mutations (commenting, claiming, resolving, updating SLA
rows), `components/ui/action-form.tsx` eliminates boilerplate:

```tsx
export function SubmitButton({
  children,
  pendingLabel = "Saving…",
  ...props
}: ButtonProps & { pendingLabel?: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} {...props}>
      {pending ? pendingLabel : children}
    </Button>
  );
}

export function ActionForm({
  action,
  children,
  className,
  hidden,
  errorClassName,
}: {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  children: ReactNode;
  className?: string;
  hidden?: Record<string, string>;
  errorClassName?: string;
}) {
  const [state, formAction] = useActionState(action, null);

  return (
    <form action={formAction} className={className}>
      {hidden &&
        Object.entries(hidden).map(([name, value]) => (
          <input key={name} type="hidden" name={name} value={value} />
        ))}
      {children}
      {state?.error && (
        <p role="alert" className={cn("mt-2 text-[11.5px] leading-4 text-danger", errorClassName)}>
          {state.error}
        </p>
      )}
      {state?.success && (
        <p role="status" className="mt-2 text-[11.5px] leading-4 text-positive">
          {state.success}
        </p>
      )}
    </form>
  );
}
```

Notice how `SubmitButton` reads `useFormStatus()` from `react-dom` so it must
be rendered *inside* a `<form>`. It automatically disables itself and swaps its
label while the Server Action is in flight.

## Full-page forms with `useActionState`

Multi-field forms (`TicketForm`, `MeasurementForm`, `ProfileForm`,
`CreateUserForm`, `UserEditForm`, `DepartmentForm`) use `useActionState`
directly so they can pass `state?.fieldErrors?.<field>` into `<Field error={...}>`
and render `<Alert>` banners at the top.

### Uncontrolled inputs vs minimal local state

Unlike the React SPA where every input has a `useState`, Next.js forms keep
most inputs **uncontrolled** (`name="..."`, `defaultValue="..."`), letting the
browser collect values into `FormData`. Local `useState` is only used where
one field drives live UI elsewhere in the form:

- `TicketForm` (`components/tickets/ticket-form.tsx`) keeps `categoryId` and
  `priority` in `useState` so selecting a category updates the live `"Routed to: …"`
  hint and selecting a priority updates `priorityHints[priority]`.
- `CreateUserForm` and `UserEditForm` keep `role` in `useState` so the
  department `<Select>` only renders when `role === "staff"`.

Because reference data (`categories`, `locations`) is fetched on the server in
`NewTicketPage` and `NetworkReportPage` and passed as props, those forms never
need client-side loading spinners for dropdown options.

## Shared UI primitives

`components/ui/` provides the building blocks used across all forms and pages:

| File | Exports | Notes |
| --- | --- | --- |
| `field.tsx` | `Field`, `Input`, `Select`, `Textarea`, `controlClass` | Label, required `*`, hint, inline error, `focus:ring-accent/15` |
| `button.tsx` | `Button`, `buttonClass` | Variants (`primary`, `secondary`, `ghost`, `danger`) and sizes |
| `empty-state.tsx` | `EmptyState`, `Alert` | Info, success, warning, danger tones |
| `panel.tsx` | `Panel` | Bordered card with optional title, description, action, `flush` |
| `page-header.tsx` | `PageHeader`, `StatStrip` | Consistent header and compact metric strip |
| `badge.tsx` | `Badge` | Status, priority, SLA, and role pills |
| `table.tsx` | `Table`, `THead`, `TBody`, `TR`, `TH`, `TD` | Horizontal scroll wrapper + `num` alignment |

`Field` is the single place that controls label, hint, and error layout across
every form in the application.

Next: [Analytics and charts](06-analytics-and-charts.md).
