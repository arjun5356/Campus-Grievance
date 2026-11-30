# 5. Forms and validation

Every write in the app follows the same shape:

1. collect values in local state;
2. validate with Zod;
3. map issues to field-level messages;
4. call a service;
5. show a pending state, then a success notice or an error;
6. refresh the affected data.

This chapter uses the ticket form as the main example, then covers the smaller
forms and the shared controls.

## Schemas as the single source of truth

`src/utils/validation.ts` contains one schema per form. The ticket schema:

```ts
export const ticketSchema = z.object({
  title: z.string().trim().min(5, "Use at least 5 characters.").max(150, "Keep the title under 150 characters."),
  description: z.string().trim().min(15, "…").max(5000, "…"),
  category_id: z.uuid("Select a category."),
  location_id: z.uuid("Select a campus location."),
  location_detail: optionalText,
  priority: z.enum(["low", "medium", "high", "urgent"]),
});
```

The limits match the database check constraints exactly. If the database allows
5–150 characters for a title, the form should not allow 151 and then fail at the
network boundary. Keeping the numbers aligned avoids a whole class of confusing
errors.

### Optional text

```ts
const optionalText = z
  .string()
  .trim()
  .max(120)
  .optional()
  .transform((value) => (value ? value : null));
```

The form sends `""` for an empty optional field. The transform converts that to
`null`, matching the nullable column. Sending `""` would violate the
`char_length between …` check for some fields or store a meaningless empty
string in others.

### Optional UUID

A department select for a non-staff account sends `""`. A UUID schema rejects
that, so:

```ts
const optionalUuid = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? null : value),
  z.uuid().nullable(),
);
```

`preprocess` runs before validation. This is clearer than making the field
`z.union([z.literal(""), z.uuid()])` and then normalizing afterwards.

### Coercion for numbers

Network measurements arrive from `<input type="number">` as strings:

```ts
download_mbps: z.coerce.number().min(0, "Enter 0 or higher.").max(10000, "Enter a realistic value."),
```

`z.coerce.number()` parses the string. An empty input becomes `0` under
JavaScript's `Number("")`, so the form also marks the input `required`; the
schema's `min(0)` accepts zero, which is a legitimate measurement.

## Mapping errors to fields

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

The first issue per field wins. `Field` renders its `error` prop under the
control and sets `aria-invalid`, so the message is associated with the input
rather than dumped in a banner.

Form-level errors (failed request, permission denied) go in an `Alert` at the
top of the form. Field errors go under the field. Mixing them makes users hunt
for the problem.

## The ticket form

State is one `useState` per field. For six fields that is clearer than a reducer
and avoids stale-object bugs:

```tsx
const [title, setTitle] = useState("");
const [categoryId, setCategoryId] = useState("");
const [priority, setPriority] = useState("medium");
const [locationId, setLocationId] = useState("");
const [locationDetail, setLocationDetail] = useState("");
const [description, setDescription] = useState("");

const [errors, setErrors] = useState<Record<string, string>>({});
const [error, setError] = useState<string | null>(null);
const [pending, setPending] = useState(false);
```

On submit:

```tsx
event.preventDefault();
setError(null);
setErrors({});

const parsed = ticketSchema.safeParse({ title, description, category_id: categoryId, … });
if (!parsed.success) {
  setErrors(fieldErrors(parsed.error));
  return;
}

setPending(true);
try {
  const id = await createTicket(parsed.data, user.id);
  navigate(`/tickets/${id}`);
} catch (cause) {
  setError(cause instanceof Error ? cause.message : "Could not submit the complaint. Try again.");
} finally {
  setPending(false);
}
```

`safeParse` avoids exceptions for expected validation failures. The service call
is wrapped because it can still fail (network, RLS, constraint). `finally`
guarantees the button is re-enabled.

### Live routing hint

The category select drives a hint:

```tsx
const selectedCategory = categories.find((item) => item.id === categoryId);
const routing = selectedCategory
  ? selectedCategory.department?.name ?? "Awaiting triage by the facilities office"
  : "Selected automatically from the category";
```

The user sees where the ticket will go before submitting. This is a small
example of using already-loaded reference data instead of a second request.

### Reference data loading

The form cannot render meaningful selects until categories and locations load.
The page shows `LoadingBlock` while `reference.loading`, `ErrorBlock` on failure,
and the form only when data exists. It does not render empty selects that look
broken.

## Login and registration

`loginSchema` checks an email shape and a non-empty password. It does not impose
a minimum length, because existing passwords may be shorter and the server is
the authority.

`registerSchema` requires eight characters, matching the project's auth policy.
On success:

- if a session is returned, navigate to the dashboard;
- if not, show "check your email to confirm your account".

The second branch matters when email confirmation is enabled. Pretending the
user is signed in would lead to an immediate redirect back to `/login`.

## Profile form

The profile form edits only `full_name` and `roll_number`:

```ts
await updateProfile({ userId, fullName, rollNumber });
await refreshProfile();
```

`refreshProfile()` re-reads the profile so the header, initials and any
role-dependent UI update immediately. The database grant allows only those two
columns; role and department are not editable here even if the form were
tampered with.

## Admin forms

Admin forms reuse the same pattern with different schemas:

- `departmentSchema` — code (2–8 letters), name (3–80), optional description.
- `categorySchema` — default department and active flag.
- `slaHoursSchema` — four integers between 1 and 720.
- `adminUserUpdateSchema` — role, optional department, active flag.

### Reset by key

`AdminUserDetailPage` renders the edit form with a key built from the record:

```tsx
<UserAccessForm
  key={`${record.id}-${record.role}-${record.department_id ?? "none"}-${record.is_active}`}
  record={record}
  isSelf={isSelf}
  onSaved={profile.refetch}
/>
```

After a successful save and refetch, the key changes and React remounts the
form with the new values. This avoids a `useEffect` that copies props into state
and the stale-state bugs that follow.

`AdminDepartmentDetailPage` uses the same trick with the department's code and
name.

### Client-side guards that mirror the database

The admin user form checks "staff requires a department" before submitting. The
`admin_update_user` RPC checks it again. The client check saves a round trip;
the server check is the one that matters.

The form also disables demoting or deactivating yourself. The RPC rejects it
regardless, and the page explains why with an info alert.

## SLA editor

The SLA screen is a grid of four number inputs per category. It validates on
save rather than on every keystroke:

```ts
for (const priority of TICKET_PRIORITIES) {
  const value = Number(values[priority]);
  if (!Number.isFinite(value) || value < 1 || value > 720) {
    setError("Every window must be between 1 and 720 hours.");
    return;
  }
  numbers[priority] = Math.round(value);
}
```

Each row saves independently, so changing one category does not submit the
whole table. A row-level error appears beneath the row, next to the inputs that
caused it.

## Shared controls

`components/common/ui.tsx` provides:

| Component | Notes |
| --- | --- |
| `Field` | Label, required marker, hint, error, `htmlFor` wiring |
| `Input`, `Select`, `Textarea` | Consistent height, border, focus ring |
| `Button` | Variants and sizes; `disabled` styling |
| `Alert` | Info, success, warning, danger tones |
| `Panel` | Bordered section with optional title, description and action |
| `StatStrip` | Compact metric row |
| `LoadingBlock`, `ErrorBlock`, `EmptyState` | The three non-happy states |
| `RangeTabs` | 7/30/90-day switch as links or buttons |

All controls use the same focus treatment:
`focus:border-accent focus:ring-2 focus:ring-accent/15`. Keyboard users get a
visible ring; mouse users do not get a distracting outline on every click.

`Field` is the only place that decides how a label, hint and error are laid out.
Pages never hand-roll that markup, which keeps spacing consistent across twenty
forms.

Next: [Analytics and charts](06-analytics-and-charts.md).
