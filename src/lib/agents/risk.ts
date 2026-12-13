import type { MonitoringEvent, AgentOutput } from "../monitoring";
export async function riskAgent(
  event: MonitoringEvent,
  outputs: AgentOutput[],
): Promise<AgentOutput> {
  const domain = outputs.filter(
    (o) =>
      o.agent === "Cybersecurity" ||
      o.agent === "Climate" ||
      (event.category === "Intelligence" && o.agent === "Intelligence"),
  );
  const base = Math.max(0, ...domain.map((o) => o.score));
  const correlation =
    event.category === "Intelligence"
      ? 0
      : (outputs.find((o) => o.agent === "Intelligence")?.score ?? 0);
  return {
    agent: "Risk Assessment",
    eventId: event.id,
    score: Math.min(100, base + correlation),
    confidence: Math.min(...domain.map((o) => o.confidence)),
    verified: event.source === "Live API Data",
    findings: [
      `Deterministic score: domain severity ${base} + regional correlation ${correlation}.`,
    ],
  };
}
