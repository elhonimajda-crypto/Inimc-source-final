import type { MonitoringEvent, AgentOutput } from "../monitoring";
import { distanceKm } from "../assistant/places";

/**
 * Intelligence agent: correlates each event with
 *  - other categories in the same region within one hour (cross-source correlation), and
 *  - open-source news (public Libyan pages and outlets) within 60 km and 24 hours.
 * Open-source reports raise attention, never certainty: they are unverified until a person checks them.
 */
export async function intelligenceAgent(
  event: MonitoringEvent,
  events: MonitoringEvent[],
): Promise<AgentOutput> {
  const time = Date.parse(event.timestamp);
  const related = events.filter(
    (other) =>
      other.id !== event.id &&
      other.region === event.region &&
      other.category !== event.category &&
      other.category !== "Intelligence" &&
      Math.abs(Date.parse(other.timestamp) - time) < 3_600_000,
  );
  const news = events.filter(
    (other) =>
      other.id !== event.id &&
      other.kind === "open-source" &&
      distanceKm(other.lat, other.lng, event.lat, event.lng) <= 60 &&
      Math.abs(Date.parse(other.timestamp) - time) < 86_400_000,
  );
  if (event.category === "Intelligence") {
    // An open-source report itself: score from its own risk value, confidence from corroboration.
    const corroborating = news.length;
    return {
      agent: "Intelligence",
      eventId: event.id,
      score: Math.round(event.value ?? 0),
      confidence: Math.min(80, 40 + corroborating * 10),
      verified: false,
      findings: [
        `Open-source report. ${corroborating} other open-source report(s) within 60 km and 24 h. Requires human verification before any action.`,
      ],
    };
  }
  return {
    agent: "Intelligence",
    eventId: event.id,
    score: Math.min(related.length * 2, 6) + Math.min(news.length * 3, 9),
    confidence: 55,
    verified: false,
    findings: [
      `${related.length} cross-source events in the same region within one hour; ${news.length} open-source news report(s) within 60 km and 24 hours. Correlation does not establish causation.`,
    ],
  };
}
