import { isInLibya, identifyRegion, type MonitoringEvent, type AgentOutput } from "../monitoring";
export async function geospatialAgent(event: MonitoringEvent): Promise<AgentOutput> {
  if (!isInLibya(event.lat, event.lng))
    throw new Error("Coordinates outside Libya; event rejected.");
  return {
    agent: "Geospatial",
    eventId: event.id,
    score: 0,
    confidence: 100,
    verified: true,
    findings: [
      `Within Libya boundary. Operational region: ${identifyRegion(event.lat, event.lng)}.`,
    ],
  };
}
