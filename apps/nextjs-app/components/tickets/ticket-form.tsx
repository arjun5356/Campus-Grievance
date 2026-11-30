"use client";

import { useActionState, useState } from "react";
import { createTicket } from "@/app/(app)/tickets/actions";
import { SubmitButton } from "@/components/ui/action-form";
import { Alert } from "@/components/ui/empty-state";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { PRIORITY_LABELS, TICKET_PRIORITIES } from "@/lib/constants";
import type { Category, Location } from "@/lib/types";

const priorityHints: Record<string, string> = {
  low: "Can wait; no disruption to daily work.",
  medium: "Affects normal use, but a workaround exists.",
  high: "Blocks teaching, work or safe use of a facility.",
  urgent: "Immediate safety, security or health risk.",
};

export function TicketForm({
  categories,
  locations,
}: {
  categories: Category[];
  locations: Location[];
}) {
  const [state, action] = useActionState(createTicket, null);
  const [categoryId, setCategoryId] = useState("");
  const [priority, setPriority] = useState("medium");

  const selectedCategory = categories.find((item) => item.id === categoryId);
  const routing = selectedCategory
    ? (selectedCategory.department?.name ?? "Awaiting triage by the facilities office")
    : "Selected automatically from the category";

  return (
    <form action={action} className="space-y-5">
      {state?.error && <Alert>{state.error}</Alert>}

      <Field
        label="Title"
        htmlFor="title"
        required
        hint="A short summary, for example “Broken projector in Room 204”."
        error={state?.fieldErrors?.title}
      >
        <Input
          id="title"
          name="title"
          maxLength={150}
          placeholder="What needs attention?"
          required
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Category"
          htmlFor="category_id"
          required
          hint={`Routed to: ${routing}`}
          error={state?.fieldErrors?.category_id}
        >
          <Select
            id="category_id"
            name="category_id"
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
          error={state?.fieldErrors?.priority}
        >
          <Select
            id="priority"
            name="priority"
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
          error={state?.fieldErrors?.location_id}
        >
          <Select id="location_id" name="location_id" defaultValue="" required>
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
          error={state?.fieldErrors?.location_detail}
        >
          <Input
            id="location_detail"
            name="location_detail"
            maxLength={120}
            placeholder="e.g. Second floor, near the stairwell"
          />
        </Field>
      </div>

      <Field
        label="Description"
        htmlFor="description"
        required
        hint="Include what is affected, since when, and anything already tried."
        error={state?.fieldErrors?.description}
      >
        <Textarea
          id="description"
          name="description"
          rows={6}
          maxLength={5000}
          placeholder="Describe the problem in detail…"
          required
        />
      </Field>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <p className="max-w-md text-[11.5px] leading-4 text-muted">
          The resolution deadline is set from the category and priority when the
          ticket is created.
        </p>
        <SubmitButton variant="primary" pendingLabel="Submitting…">
          Submit complaint
        </SubmitButton>
      </div>
    </form>
  );
}
