"use client";

import { useActionState } from "react";
import { submitMeasurement } from "@/app/(app)/network/actions";
import { SubmitButton } from "@/components/ui/action-form";
import { Alert } from "@/components/ui/empty-state";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import {
  CONNECTION_LABELS,
  ISSUE_LABELS,
  NETWORK_ISSUE_TYPES,
} from "@/lib/constants";
import type { ConnectionType, Location } from "@/lib/types";

const connectionTypes: ConnectionType[] = ["wifi", "ethernet", "mobile"];

export function MeasurementForm({ locations }: { locations: Location[] }) {
  const [state, action] = useActionState(submitMeasurement, null);

  return (
    <form action={action} className="space-y-5">
      {state?.error && <Alert>{state.error}</Alert>}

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
          hint="Optional — helps the network team locate the access point."
          error={state?.fieldErrors?.location_detail}
        >
          <Input
            id="location_detail"
            name="location_detail"
            maxLength={120}
            placeholder="e.g. Third floor, east wing"
          />
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Connection type"
          htmlFor="connection_type"
          required
          error={state?.fieldErrors?.connection_type}
        >
          <Select id="connection_type" name="connection_type" defaultValue="wifi">
            {connectionTypes.map((value) => (
              <option key={value} value={value}>
                {CONNECTION_LABELS[value]}
              </option>
            ))}
          </Select>
        </Field>

        <Field
          label="Main issue"
          htmlFor="issue_type"
          required
          error={state?.fieldErrors?.issue_type}
        >
          <Select id="issue_type" name="issue_type" defaultValue="slow">
            {NETWORK_ISSUE_TYPES.map((value) => (
              <option key={value} value={value}>
                {ISSUE_LABELS[value]}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <fieldset className="rounded-lg border border-line px-4 py-3">
        <legend className="px-1 text-[12.5px] font-medium text-ink-soft">
          Speed test results
        </legend>
        <p className="mb-3 text-[11.5px] leading-4 text-muted">
          Use a public speed test (for example fast.com or speedtest.net) while
          connected to the campus network, then enter the results.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Download (Mbps)"
            htmlFor="download_mbps"
            required
            error={state?.fieldErrors?.download_mbps}
          >
            <Input
              id="download_mbps"
              name="download_mbps"
              type="number"
              inputMode="decimal"
              min={0}
              max={10000}
              step="0.01"
              placeholder="e.g. 42.5"
              required
            />
          </Field>

          <Field
            label="Upload (Mbps)"
            htmlFor="upload_mbps"
            required
            error={state?.fieldErrors?.upload_mbps}
          >
            <Input
              id="upload_mbps"
              name="upload_mbps"
              type="number"
              inputMode="decimal"
              min={0}
              max={10000}
              step="0.01"
              placeholder="e.g. 18.2"
              required
            />
          </Field>

          <Field
            label="Latency (ms)"
            htmlFor="latency_ms"
            required
            error={state?.fieldErrors?.latency_ms}
          >
            <Input
              id="latency_ms"
              name="latency_ms"
              type="number"
              inputMode="decimal"
              min={0}
              max={60000}
              step="0.01"
              placeholder="e.g. 38"
              required
            />
          </Field>

          <Field
            label="Packet loss (%)"
            htmlFor="packet_loss_pct"
            required
            hint="Enter 0 if no loss was measured."
            error={state?.fieldErrors?.packet_loss_pct}
          >
            <Input
              id="packet_loss_pct"
              name="packet_loss_pct"
              type="number"
              inputMode="decimal"
              min={0}
              max={100}
              step="0.01"
              placeholder="e.g. 1.5"
              required
            />
          </Field>
        </div>
      </fieldset>

      <Field
        label="What were you doing when the problem occurred?"
        htmlFor="description"
        required
        hint="Mention the time, device and whether the problem is constant or intermittent."
        error={state?.fieldErrors?.description}
      >
        <Textarea
          id="description"
          name="description"
          rows={4}
          maxLength={2000}
          placeholder="Video calls keep dropping every few minutes in the evening…"
          required
        />
      </Field>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <p className="max-w-md text-[11.5px] leading-4 text-muted">
          Measurements are stored as user-reported observations and are averaged
          with other submissions. They are not continuous network monitoring.
        </p>
        <SubmitButton variant="primary" pendingLabel="Submitting…">
          Submit report
        </SubmitButton>
      </div>
    </form>
  );
}
