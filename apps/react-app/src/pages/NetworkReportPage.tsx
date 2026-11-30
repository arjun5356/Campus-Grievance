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
import { submitMeasurement } from "@/services/network";
import {
  CONNECTION_LABELS,
  ISSUE_LABELS,
  NETWORK_ISSUE_TYPES,
} from "@/utils/constants";
import { fieldErrors, measurementSchema } from "@/utils/validation";
import type { ConnectionType } from "@/types";
import { buttonClass } from "@/components/common/buttonClass";

const connectionTypes: ConnectionType[] = ["wifi", "ethernet", "mobile"];

export default function NetworkReportPage() {
  usePageTitle("Report network quality");
  const { user } = useAuth();
  const navigate = useNavigate();
  const reference = useReferenceData();

  const [locationId, setLocationId] = useState("");
  const [locationDetail, setLocationDetail] = useState("");
  const [connectionType, setConnectionType] = useState("wifi");
  const [issueType, setIssueType] = useState("slow");
  const [download, setDownload] = useState("");
  const [upload, setUpload] = useState("");
  const [latency, setLatency] = useState("");
  const [loss, setLoss] = useState("");
  const [description, setDescription] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setErrors({});

    const parsed = measurementSchema.safeParse({
      location_id: locationId,
      location_detail: locationDetail,
      connection_type: connectionType,
      issue_type: issueType,
      download_mbps: download,
      upload_mbps: upload,
      latency_ms: latency,
      packet_loss_pct: loss,
      description,
    });

    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }

    if (!user) return;

    setPending(true);
    try {
      await submitMeasurement(parsed.data, user.id);
      navigate("/network?submitted=1");
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not submit the measurement. Try again.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Report network quality"
        description="Submit a speed test result from a specific campus location. Reports are averaged with others to build the campus network picture."
        actions={
          <Link to="/network" className={buttonClass("secondary", "sm")}>
            Back to network health
          </Link>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <Panel title="Measurement details">
          {reference.error ? (
            <ErrorBlock message={reference.error} onRetry={reference.refetch} />
          ) : reference.loading ? (
            <LoadingBlock label="Loading campus locations" />
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {error && <Alert>{error}</Alert>}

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
                    {(reference.data?.locations ?? [])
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
                  error={errors.location_detail}
                >
                  <Input
                    id="location_detail"
                    maxLength={120}
                    placeholder="e.g. Third floor, east wing"
                    value={locationDetail}
                    onChange={(event) => setLocationDetail(event.target.value)}
                  />
                </Field>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Connection type"
                  htmlFor="connection_type"
                  required
                  error={errors.connection_type}
                >
                  <Select
                    id="connection_type"
                    value={connectionType}
                    onChange={(event) => setConnectionType(event.target.value)}
                  >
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
                  error={errors.issue_type}
                >
                  <Select
                    id="issue_type"
                    value={issueType}
                    onChange={(event) => setIssueType(event.target.value)}
                  >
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
                  Use a public speed test (for example fast.com or speedtest.net)
                  while connected to the campus network, then enter the results.
                </p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field
                    label="Download (Mbps)"
                    htmlFor="download_mbps"
                    required
                    error={errors.download_mbps}
                  >
                    <Input
                      id="download_mbps"
                      type="number"
                      inputMode="decimal"
                      min={0}
                      max={10000}
                      step="0.01"
                      placeholder="e.g. 42.5"
                      value={download}
                      onChange={(event) => setDownload(event.target.value)}
                      required
                    />
                  </Field>

                  <Field
                    label="Upload (Mbps)"
                    htmlFor="upload_mbps"
                    required
                    error={errors.upload_mbps}
                  >
                    <Input
                      id="upload_mbps"
                      type="number"
                      inputMode="decimal"
                      min={0}
                      max={10000}
                      step="0.01"
                      placeholder="e.g. 18.2"
                      value={upload}
                      onChange={(event) => setUpload(event.target.value)}
                      required
                    />
                  </Field>

                  <Field
                    label="Latency (ms)"
                    htmlFor="latency_ms"
                    required
                    error={errors.latency_ms}
                  >
                    <Input
                      id="latency_ms"
                      type="number"
                      inputMode="decimal"
                      min={0}
                      max={60000}
                      step="0.01"
                      placeholder="e.g. 38"
                      value={latency}
                      onChange={(event) => setLatency(event.target.value)}
                      required
                    />
                  </Field>

                  <Field
                    label="Packet loss (%)"
                    htmlFor="packet_loss_pct"
                    required
                    hint="Enter 0 if no loss was measured."
                    error={errors.packet_loss_pct}
                  >
                    <Input
                      id="packet_loss_pct"
                      type="number"
                      inputMode="decimal"
                      min={0}
                      max={100}
                      step="0.01"
                      placeholder="e.g. 1.5"
                      value={loss}
                      onChange={(event) => setLoss(event.target.value)}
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
                error={errors.description}
              >
                <Textarea
                  id="description"
                  rows={4}
                  maxLength={2000}
                  placeholder="Video calls keep dropping every few minutes in the evening…"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  required
                />
              </Field>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                <p className="max-w-md text-[11.5px] leading-4 text-muted">
                  Measurements are stored as user-reported observations and are
                  averaged with other submissions. They are not continuous network
                  monitoring.
                </p>
                <Button type="submit" variant="primary" disabled={pending}>
                  {pending ? "Submitting…" : "Submit report"}
                </Button>
              </div>
            </form>
          )}
        </Panel>

        <aside className="space-y-4">
          <Panel title="How to measure">
            <ol className="space-y-3 text-[12.5px] leading-5 text-ink-soft">
              <li>
                <span className="font-medium text-ink">
                  1. Connect to campus network.
                </span>{" "}
                Use the Wi-Fi or wired connection you want to report, not mobile
                data.
              </li>
              <li>
                <span className="font-medium text-ink">2. Run a speed test.</span>{" "}
                Use a public test such as fast.com or speedtest.net and note
                download, upload, latency and packet loss.
              </li>
              <li>
                <span className="font-medium text-ink">
                  3. Submit while in place.
                </span>{" "}
                Report the building and as precise a location as you can.
              </li>
            </ol>
          </Panel>

          <Panel title="What happens next">
            <p className="text-[12.5px] leading-5 text-ink-soft">
              Your report is stored against your account and included in location
              averages. Network staff use repeated reports to spot areas with
              persistent problems. Individual reports are not a substitute for a
              maintenance ticket — report a fault through the ticket system if the
              connection is unusable.
            </p>
          </Panel>
        </aside>
      </div>
    </>
  );
}
