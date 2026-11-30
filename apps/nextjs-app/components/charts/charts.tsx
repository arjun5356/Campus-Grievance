"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { EmptyState } from "@/components/ui/empty-state";
import { formatShortDate } from "@/lib/format";

const ACCENT = "#f26419";
const ACCENT_MUTED = "#fdb087";
const NEUTRAL = "#98a2b3";
const LINE = "#eaecf0";
const AXIS = "#667085";

const tooltipStyle = {
  border: `1px solid ${LINE}`,
  borderRadius: 8,
  fontSize: 12,
  boxShadow: "0 4px 12px rgba(16,24,40,0.06)",
  padding: "6px 10px",
} as const;

const axisProps = {
  tick: { fontSize: 11, fill: AXIS },
  axisLine: { stroke: LINE },
  tickLine: false,
} as const;

export function TicketVolumeChart({
  data,
}: {
  data: Array<{ date: string; created: number; resolved: number }>;
}) {
  if (data.every((row) => row.created === 0 && row.resolved === 0)) {
    return (
      <EmptyState
        title="No ticket movement in this period"
        description="Volume appears once tickets are created or resolved."
        className="py-8"
      />
    );
  }

  const rows = data.map((row) => ({
    ...row,
    label: formatShortDate(row.date),
  }));

  return (
    <div className="h-[240px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 4, right: 8, bottom: 0, left: -18 }}>
          <CartesianGrid vertical={false} stroke={LINE} />
          <XAxis dataKey="label" {...axisProps} interval="preserveStartEnd" />
          <YAxis allowDecimals={false} {...axisProps} width={36} />
          <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "rgba(242,100,25,0.05)" }} />
          <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11 }} />
          <Bar dataKey="created" name="Created" fill={ACCENT} radius={[4, 4, 0, 0]} />
          <Bar dataKey="resolved" name="Resolved" fill={NEUTRAL} radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CountBarChart({
  data,
  color = ACCENT,
  unit = "",
  emptyTitle = "No data for this period",
  height = 240,
}: {
  data: Array<{ label: string; value: number }>;
  color?: string;
  unit?: string;
  emptyTitle?: string;
  height?: number;
}) {
  const rows = data.filter((row) => row.value > 0);

  if (rows.length === 0) {
    return <EmptyState title={emptyTitle} className="py-8" />;
  }

  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={rows}
          layout="vertical"
          margin={{ top: 0, right: 16, bottom: 0, left: 0 }}
        >
          <CartesianGrid horizontal={false} stroke={LINE} />
          <XAxis type="number" allowDecimals={false} {...axisProps} />
          <YAxis
            type="category"
            dataKey="label"
            width={132}
            {...axisProps}
            tick={{ fontSize: 11, fill: AXIS }}
          />
          <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "rgba(242,100,25,0.05)" }} />
          <Bar dataKey="value" name="Value" fill={color} unit={unit} radius={[0, 4, 4, 0]} barSize={14} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function LatencyLossChart({
  data,
}: {
  data: Array<{ label: string; latency: number; loss: number }>;
}) {
  const rows = data.filter((row) => row.latency > 0 || row.loss > 0);

  if (rows.length === 0) {
    return (
      <EmptyState
        title="No latency or packet-loss measurements"
        className="py-8"
      />
    );
  }

  return (
    <div className="h-[260px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={rows} margin={{ top: 4, right: 8, bottom: 0, left: -18 }}>
          <CartesianGrid vertical={false} stroke={LINE} />
          <XAxis
            dataKey="label"
            {...axisProps}
            interval={0}
            height={50}
            angle={-18}
            textAnchor="end"
          />
          <YAxis
            yAxisId="latency"
            {...axisProps}
            width={44}
            unit=" ms"
          />
          <YAxis
            yAxisId="loss"
            orientation="right"
            {...axisProps}
            width={40}
            unit="%"
          />
          <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "rgba(242,100,25,0.05)" }} />
          <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11 }} />
          <Bar
            yAxisId="latency"
            dataKey="latency"
            name="Latency (ms)"
            fill={ACCENT}
            radius={[4, 4, 0, 0]}
          />
          <Bar
            yAxisId="loss"
            dataKey="loss"
            name="Packet loss (%)"
            fill={NEUTRAL}
            radius={[4, 4, 0, 0]}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

export function SpeedComparisonChart({
  data,
}: {
  data: Array<{ label: string; download: number; upload: number }>;
}) {
  const rows = data.filter((row) => row.download > 0 || row.upload > 0);

  if (rows.length === 0) {
    return <EmptyState title="No speed measurements reported" className="py-8" />;
  }

  return (
    <div className="h-[260px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 4, right: 8, bottom: 0, left: -18 }}>
          <CartesianGrid vertical={false} stroke={LINE} />
          <XAxis dataKey="label" {...axisProps} interval={0} height={50} angle={-18} textAnchor="end" />
          <YAxis {...axisProps} width={40} unit=" " />
          <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "rgba(242,100,25,0.05)" }} />
          <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11 }} />
          <Bar dataKey="download" name="Download" fill={ACCENT} unit=" Mbps" radius={[4, 4, 0, 0]} />
          <Bar dataKey="upload" name="Upload" fill={ACCENT_MUTED} unit=" Mbps" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
