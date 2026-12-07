import { describe, it, expect } from "vitest";
import { isInLibya, identifyRegion, sampleEvents } from "../monitoring";
import { orchestrate } from "./orchestrator";
describe("Libya operational scope", () => {
  it("accepts Libya cities and rejects nearby foreign locations", () => {
    expect(isInLibya(32.8872, 13.1913)).toBe(true);
    expect(isInLibya(36.8, 10.18)).toBe(false);
    expect(isInLibya(30.04, 31.24)).toBe(false);
    expect(isInLibya(NaN, 13)).toBe(false);
    expect(sampleEvents.every((e) => isInLibya(e.lat, e.lng))).toBe(true);
  });
  it("assigns Eastern, Western and Southern operational regions", () => {
    expect(identifyRegion(32.8872, 13.1913)).toBe("Western");
    expect(identifyRegion(32.1194, 20.0868)).toBe("Eastern");
    expect(identifyRegion(27.0377, 14.4283)).toBe("Southern");
  });
  it("runs all six agents and requires human review without execution", async () => {
    const first = sampleEvents[0];
    if (!first) throw new Error("Missing fixture");
    const result = await orchestrate([first]);
    expect(result.analyses[0]?.outputs).toHaveLength(6);
    expect(result.analyses[0]?.score).toBe(85);
    expect(result.analyses[0]?.verified).toBe(false);
    expect(result.analyses[0]?.outputs.at(-1)?.findings).toContain(
      "Human approval required. No automated response is executed.",
    );
    expect(result.audit).toHaveLength(6);
  });
  it("rejects duplicates and out-of-country events with an audit record", async () => {
    const first = sampleEvents[0];
    if (!first) throw new Error("Missing fixture");
    const result = await orchestrate([
      first,
      first,
      { ...first, id: "foreign", lat: 36.8, lng: 10.18 },
    ]);
    expect(result.analyses).toHaveLength(1);
    expect(result.audit.some((a) => a.status === "duplicate")).toBe(true);
    expect(result.audit.some((a) => a.status === "error")).toBe(true);
  });
});
