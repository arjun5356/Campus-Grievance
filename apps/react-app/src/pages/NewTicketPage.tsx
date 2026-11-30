import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Alert,
  Button,
  ErrorBlock,
  Field,
  Input,
  LoadingBlock,
  PageHeader,
  Panel,
  Select,
  Textarea,
} from "@/components/common/ui";
import { useAuth } from "@/context/auth-context";
import { useReferenceData } from "@/hooks/queries";
import { usePageTitle } from "@/hooks/usePageTitle";
import { createTicket } from "@/services/ticket-actions";
import { PRIORITY_LABELS, TICKET_PRIORITIES } from "@/utils/constants";
import { fieldErrors, ticketSchema } from "@/utils/validation";
import { buttonClass } from "@/components/common/buttonClass";

const priorityHints: Record<string, string> = {
  low: "Can wait; no disruption to daily work.",
  medium: "Affects normal use, but a workaround exists.",
  high: "Blocks teaching, work or safe use of a facility.",
  urgent: "Immediate safety, security or health risk.",
};

export default function NewTicketPage() {
  usePageTitle("New complaint");
  const { user } = useAuth();
  const navigate = useNavigate();
  const reference = useReferenceData();

  const [title, setTitle] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [priority, setPriority] = useState("medium");
  const [locationId, setLocationId] = useState("");
  const [locationDetail, setLocationDetail] = useState("");
  const [description, setDescription] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const categories = reference.data?.categories ?? [];
  const locations = reference.data?.locations ?? [];
  const selectedCategory = categories.find((item) => item.id === categoryId);
  const routing = selectedCategory
    ? (selectedCategory.department?.name ??
      "Awaiting triage by the facilities office")
    : "Selected automatically from the category";

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setErrors({});

    const parsed = ticketSchema.safeParse({
      title,
      description,
      category_id: categoryId,
      location_id: locationId,
      location_detail: locationDetail,
      priority,
    });

    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }

    if (!user) return;

    setPending(true);
    try {
      const id = await createTicket(parsed.data, user.id);
      navigate(`/tickets/${id}`);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not submit the complaint. Try again.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <PageHeader
        title="New complaint"
        description="Report a maintenance, IT, hostel or academic issue. The ticket is routed to the responsible department automatically."
        actions={
          <Link to="/tickets" className={buttonClass("secondary", "sm")}>
            Cancel
          </Link>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <Panel title="Complaint details">
          {reference.error ? (
            <ErrorBlock message={reference.error} onRetry={reference.refetch} />
          ) : reference.loading ? (
            <LoadingBlock label="Loading categories" />
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {error && <Alert>{error}</Alert>}

              <Field
                label="Title"
                htmlFor="title"
                required
                hint="A short summary, for example “Broken projector in Room 204”."
                error={errors.title}
              >
                <Input
                  id="title"
                  maxLength={150}
                  placeholder="What needs attention?"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  required
                />
              </Field>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Category"
                  htmlFor="category_id"
                  required
                  hint={`Routed to: ${routing}`}
                  error={errors.category_id}
                >
                  <Select
                    id="category_id"
                    value={categoryId}
                    onChange={(event) => setCategoryId(event.target.value)}
                    required
                  >
                    <option value="">Select a category</option>
                    {categories
                      .filter((category) => category.is_active)
                      .map((category) => (
                        <option key={category.id} value={category.id}>
                          {category.name}
                        </option>
                      ))}
                  </Select>
                </Field>

                <Field
                  label="Priority"
                  htmlFor="priority"
                  required
                  hint={priorityHints[priority]}
                  error={errors.priority}
                >
                  <Select
                    id="priority"
                    value={priority}
                    onChange={(event) => setPriority(event.target.value)}
                  >
                    {TICKET_PRIORITIES.map((value) => (
                      <option key={value} value={value}>
                        {PRIORITY_LABELS[value]}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Campus location"
                  htmlFor="location_id"
                  required
                  error={errors.location_id}
                >
                  <Select
                    id="location_id"
                    value={locationId}
                    onChange={(event) => setLocationId(event.target.value)}
                    required
                  >
                    <option value="">Select a building or area</option>
                    {locations
                      .filter((location) => location.is_active)
                      .map((location) => (
                        <option key={location.id} value={location.id}>
                          {location.name} ({location.building_code})
                        </option>
                      ))}
                  </Select>
                </Field>

                <Field
                  label="Room, floor or landmark"
                  htmlFor="location_detail"
                  hint="Optional — helps the team find the exact spot."
                  error={errors.location_detail}
                >
                  <Input
                    id="location_detail"
                    maxLength={120}
                    placeholder="e.g. Second floor, near the stairwell"
                    value={locationDetail}
                    onChange={(event) => setLocationDetail(event.target.value)}
                  />
                </Field>
              </div>

              <Field
                label="Description"
                htmlFor="description"
                required
                hint="Include what is affected, since when, and anything already tried."
                error={errors.description}
              >
                <Textarea
                  id="description"
                  rows={6}
                  maxLength={5000}
                  placeholder="Describe the problem in detail…"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  required
                />
              </Field>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                <p className="max-w-md text-[11.5px] leading-4 text-muted">
                  The resolution deadline is set from the category and priority
                  when the ticket is created.
                </p>
                <Button type="submit" variant="primary" disabled={pending}>
                  {pending ? "Submitting…" : "Submit complaint"}
                </Button>
              </div>
            </form>
          )}
        </Panel>

        <aside className="space-y-4">
          <Panel title="How routing works">
            <ol className="space-y-3 text-[12.5px] leading-5 text-ink-soft">
              <li>
                <span className="font-medium text-ink">
                  1. Category sets the department.
                </span>{" "}
                Each category has a default owner; “Other” is triaged by the
                facilities office.
              </li>
              <li>
                <span className="font-medium text-ink">
                  2. Priority sets the deadline.
                </span>{" "}
                Lower priority tickets are not ignored — they simply have a
                longer resolution window.
              </li>
              <li>
                <span className="font-medium text-ink">
                  3. Deadlines are tracked.
                </span>{" "}
                Overdue tickets surface in department queues and escalations.
              </li>
            </ol>
          </Panel>

          <Panel title="Before you submit">
            <ul className="space-y-2 text-[12.5px] leading-5 text-ink-soft">
              <li>Check that the issue is not already reported on your ticket list.</li>
              <li>Include the room or floor if the problem is inside a building.</li>
              <li>Mark safety hazards and outages as high or urgent.</li>
            </ul>
          </Panel>
        </aside>
      </div>
    </>
  );
}
