import type { MonitoringEvent, AgentOutput } from "../monitoring";
export async function climateAgent(event: MonitoringEvent): Promise<AgentOutput> {
  const applicable = ["Weather", "Wildfire", "Disaster"].includes(event.category);
  return {
    agent: "Climate",
    eventId: event.id,
    score: applicable ? { High: 80, Medium: 50, Low: 20 }[event.severity] : 0,
    confidence: event.source === "Live API Data" ? 90 : 50,
    verified: event.source === "Live API Data",
    findings: [
      applicable
        ? "Environmental observation assessed against severity rules."
        : "No environmental indicators in this event.",
    ],
  };
}
