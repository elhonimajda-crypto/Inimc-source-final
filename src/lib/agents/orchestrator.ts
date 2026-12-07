import { cybersecurityAgent } from "./cybersecurity";
import { climateAgent } from "./climate";
import { geospatialAgent } from "./geospatial";
import { intelligenceAgent } from "./intelligence";
import { riskAgent } from "./risk";
import { responseAgent } from "./response";
import {
  identifyRegion,
  type MonitoringEvent,
  type Analysis,
  type AuditEntry,
} from "../monitoring";
export async function orchestrate(
  events: MonitoringEvent[],
): Promise<{ analyses: Analysis[]; audit: AuditEntry[] }> {
  const audit: AuditEntry[] = [];
  const seen = new Set<string>();
  const log = (
    agent: string,
    eventId: string,
    action: string,
    status: AuditEntry["status"] = "success",
  ) =>
    audit.push({
      id: `audit-${audit.length}`,
      time: new Date().toISOString(),
      agent,
      eventId,
      action,
      status,
    });
  const valid: MonitoringEvent[] = [];
  for (const event of events) {
    if (seen.has(event.id)) {
      log("Orchestrator", event.id, "Duplicate event rejected", "duplicate");
      continue;
    }
    seen.add(event.id);
    try {
      await geospatialAgent(event);
      valid.push({ ...event, region: identifyRegion(event.lat, event.lng) });
    } catch (error) {
      log(
        "Geospatial",
        event.id,
        error instanceof Error ? error.message : "Validation failed",
        "error",
      );
    }
  }
  const analyses = await Promise.all(
    valid.map(async (event) => {
      const outputs = await Promise.all([
        cybersecurityAgent(event),
        climateAgent(event),
        geospatialAgent(event),
        intelligenceAgent(event, valid),
      ]);
      const risk = await riskAgent(event, outputs);
      const response = await responseAgent(event, risk);
      outputs.push(risk, response);
      outputs.forEach((o) => log(o.agent, event.id, o.findings.join(" ")));
      return {
        event,
        outputs,
        score: risk.score,
        recommendation: response.recommendation ?? "Review event.",
        confidence: risk.confidence,
        verified: risk.verified,
      };
    }),
  );
  return { analyses, audit };
}
