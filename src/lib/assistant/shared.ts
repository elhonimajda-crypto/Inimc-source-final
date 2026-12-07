// Pure helpers shared by the voice assistant's browser component and its server function.
import { z } from "zod";
import {
  identifyRegion,
  type Analysis,
  type AuditEntry,
  type Language,
  type MonitoringEvent,
} from "@/lib/monitoring";
import { findPlace, placeNames } from "./places";

export const proposalSchema = z.object({
  category: z.enum(["Cybersecurity", "Weather", "Wildfire", "Disaster"]),
  severity: z.enum(["High", "Medium", "Low"]),
  location: z.enum(placeNames),
  title: z.string().min(3).max(120),
  titleAr: z.string().min(2).max(120),
  detail: z.string().min(3).max(600),
  detailAr: z.string().min(2).max(600),
});
export type EventProposal = z.infer<typeof proposalSchema>;

export const askInputSchema = z.object({
  language: z.enum(["en", "ar"]),
  page: z.string().max(120),
  snapshot: z.string().max(40_000),
  history: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(4000) }))
    .max(20),
  message: z.string().max(4000),
  // JPEG as base64, without the data: prefix (about 3 MB at most)
  image: z
    .string()
    .max(4_000_000)
    .regex(/^[A-Za-z0-9+/=]+$/)
    .optional(),
});
export type AskInput = z.infer<typeof askInputSchema>;

export type AskResult =
  | { ok: true; reply: string; proposal?: EventProposal }
  | { ok: false; error: "not_enabled" | "credits" | "rate_limited" | "failed" };

/** A compact, readable picture of the dashboard, sent with every question. */
export function buildSnapshot(input: {
  events: MonitoringEvent[];
  analyses: Analysis[];
  audit: AuditEntry[];
  approved: Set<string>;
  weatherStatus: string;
  selected: MonitoringEvent | null;
}): string {
  const lines: string[] = [];
  lines.push(`Weather source status: ${input.weatherStatus}`);
  if (input.selected) lines.push(`Event currently open on screen: ${input.selected.id}`);
  lines.push("", "Events (id | category | severity | location, region | source | time | title):");
  for (const e of input.events.slice(0, 120)) {
    const a = input.analyses.find((x) => x.event.id === e.id);
    lines.push(
      `- ${e.id} | ${e.category} | ${e.severity} | ${e.location}, ${e.region} | ${e.source} | ${e.timestamp} | ${e.title}` +
        (e.value !== undefined ? ` | value ${e.value}` : "") +
        `\n  detail: ${e.detail.slice(0, 300)}` +
        (a
          ? `\n  analysis: risk ${a.score}/100, confidence ${a.confidence}%, ${a.verified ? "verified" : "unverified"}; recommendation: ${a.recommendation}` +
            `; human approval: ${input.approved.has(e.id) ? "approved for review" : "pending"}`
          : "\n  analysis: not available (rejected or not yet run)"),
    );
  }
  const recent = input.audit.slice(0, 12);
  if (recent.length) {
    lines.push("", "Latest audit trail entries:");
    for (const r of recent)
      lines.push(`- ${r.time} ${r.agent} ${r.eventId} [${r.status}] ${r.action.slice(0, 160)}`);
  }
  return lines.join("\n").slice(0, 40_000);
}

/** Turns an approved proposal into a dashboard event; the six agents then analyse it. */
export function proposalToEvent(p: EventProposal, now = new Date()): MonitoringEvent {
  const place = findPlace(p.location);
  if (!place) throw new Error("Unknown location");
  return {
    id: `FIELD-${now.getTime().toString(36).toUpperCase()}`,
    title: p.title,
    titleAr: p.titleAr,
    category: p.category,
    lat: place.lat,
    lng: place.lng,
    location: place.name,
    locationAr: place.ar,
    region: identifyRegion(place.lat, place.lng),
    severity: p.severity,
    source: "Field Report",
    detail: `Field report from a photo, reviewed by a team member. Unverified. ${p.detail}`,
    detailAr: `بلاغ ميداني من صورة راجعه أحد أعضاء الفريق. غير مؤكد. ${p.detailAr}`,
    timestamp: now.toISOString(),
  };
}

export const voiceLocale = (l: Language) => (l === "ar" ? "ar-SA" : "en-US");
