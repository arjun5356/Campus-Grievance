import { MIN_NETWORK_SAMPLES } from "@/lib/constants";

/**
 * Quality score (0–100) is computed inside Postgres
 * (`network_quality_score`) so per-measurement and aggregate views agree:
 *
 *   download: min(down/100, 1) * 40
 *   upload:   min(up/50, 1)    * 20
 *   latency:  clamp((200 - ms) / 180, 0, 1) * 25
 *   loss:     clamp((10 - pct) / 10, 0, 1) * 15
 */
export function qualityBand(
  score,
  samples = MIN_NETWORK_SAMPLES,
) {
  if (samples < MIN_NETWORK_SAMPLES) {
    return { label: "Insufficient data", tone: "neutral" };
  }
  if (score === null || score === undefined) {
    return { label: "Insufficient data", tone: "neutral" };
  }
  if (score >= 75) return { label: "Good", tone: "positive" };
  if (score >= 45) return { label: "Fair", tone: "warn" };
  return { label: "Poor", tone: "danger" };
}
