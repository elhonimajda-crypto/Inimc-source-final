import type { MonitoringEvent, AgentOutput } from "../monitoring";
export async function intelligenceAgent(
  event: MonitoringEvent,
  events: MonitoringEvent[],
): Promise<AgentOutput> {
  const related = events.filter(
    (other) =>
      other.id !== event.id &&
      other.region === event.region &&
      other.category !== event.category &&
      Math.abs(Date.parse(other.timestamp) - Date.parse(event.timestamp)) < 3600000,
  );
  return {
    agent: "Intelligence",
    eventId: event.id,
    score: Math.min(related.length * 2, 6),
    confidence: 55,
    verified: false,
    findings: [
      `${related.length} cross-source events in the same operational region within one hour. Correlation does not establish causation.`,
    ],
  };
}
