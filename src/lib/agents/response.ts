import type { MonitoringEvent, AgentOutput } from "../monitoring";
export async function responseAgent(
  event: MonitoringEvent,
  risk: AgentOutput,
): Promise<AgentOutput> {
  const recommendation =
    event.category === "Intelligence"
      ? "Open-source report: verify with the competent authority and at least one independent source before briefing; do not act on social media alone."
      : event.category === "Cybersecurity"
        ? "Review authorized logs and verify affected assets. Escalate to a security analyst; do not automatically block any system."
        : event.category === "Wildfire"
          ? "Verify the thermal observation with official sources and request a local assessment."
          : event.category === "Disaster"
            ? "Review local preparedness and verify any alert with the competent authority."
            : "Verify current weather observations and notify the regional duty officer.";
  return {
    agent: "Response",
    eventId: event.id,
    score: risk.score,
    confidence: risk.confidence,
    verified: false,
    findings: ["Human approval required. No automated response is executed."],
    recommendation,
  };
}
