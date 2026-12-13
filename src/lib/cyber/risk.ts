// Cyber risk scoring. Documented in docs/methodology.md; every input is visible in the result.
//
//   event risk  r = 100 × S × E × A × X × (1 − 0.6 × C)
//     S severity          0–1  (source severity / 10; High 0.8, Medium 0.5, Low 0.2 when only a label exists)
//     E evidence          confirmed 1.0 · corroborated 0.8 · single-source 0.6 · unverified 0.4
//     A asset criticality 1–5 → 0.2–1.0 (3 when unknown)
//     X exploitability    0–1 → 0.5–1.0 (0.5 when unknown, i.e. X = 0.75)
//     C controls          0–1 effectiveness of controls already in place (0 when unknown)
//
//   overall risk R = 100 × (1 − Π (1 − r_i / 100))   (independent-events combination; bounded 0–100)
import type { MonitoringEvent } from "@/lib/monitoring";

export type Evidence = "confirmed" | "corroborated" | "single-source" | "unverified";
export interface RiskInputs {
  severity: number; // 0–10
  evidence: Evidence;
  assetCriticality: number; // 1–5
  exploitability: number; // 0–1
  controls: number; // 0–1
}
export const evidenceWeight: Record<Evidence, number> = {
  confirmed: 1,
  corroborated: 0.8,
  "single-source": 0.6,
  unverified: 0.4,
};
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function eventRisk(i: RiskInputs): number {
  const S = clamp(i.severity, 0, 10) / 10;
  const E = evidenceWeight[i.evidence];
  const A = clamp(i.assetCriticality, 1, 5) / 5;
  const X = 0.5 + 0.5 * clamp(i.exploitability, 0, 1);
  const C = 1 - 0.6 * clamp(i.controls, 0, 1);
  return Math.round(100 * S * E * A * X * C * 10) / 10;
}

export function combineRisk(scores: number[]): number {
  const keep = scores.reduce((p, r) => p * (1 - clamp(r, 0, 100) / 100), 1);
  return Math.round(100 * (1 - keep));
}

/** Inputs for an event that carries only a severity label (e.g. an authorized log import). */
export function defaultInputs(e: MonitoringEvent): RiskInputs {
  return {
    severity: e.severity === "High" ? 8 : e.severity === "Medium" ? 5 : 2,
    evidence: e.source === "Simulated Data" ? "unverified" : "single-source",
    assetCriticality: 3,
    exploitability: 0.5,
    controls: 0,
  };
}

export interface CyberRiskSummary {
  score: number;
  threats: number;
  open: number;
  trend24h: number;
  trend7d: number;
  contributors: { event: MonitoringEvent; risk: number; inputs: RiskInputs }[];
}

export function summarizeCyberRisk(
  events: MonitoringEvent[],
  resolved: Set<string>,
  now = Date.now(),
): CyberRiskSummary {
  const cyber = events.filter((e) => e.category === "Cybersecurity");
  const scored = cyber.map((event) => {
    const inputs = defaultInputs(event);
    return { event, inputs, risk: eventRisk(inputs) };
  });
  const open = scored.filter((s) => !resolved.has(s.event.id));
  const within = (ms: number) =>
    combineRisk(open.filter((s) => now - Date.parse(s.event.timestamp) <= ms).map((s) => s.risk));
  return {
    score: combineRisk(open.map((s) => s.risk)),
    threats: cyber.length,
    open: open.length,
    trend24h: within(86_400_000),
    trend7d: within(7 * 86_400_000),
    contributors: [...open].sort((a, b) => b.risk - a.risk).slice(0, 5),
  };
}
