import { describe, expect, it } from "vitest";
import { sampleEvents } from "@/lib/monitoring";
import { combineRisk, eventRisk, summarizeCyberRisk } from "./risk";

describe("cyber risk methodology", () => {
  it("scores a confirmed critical exploit on a crown-jewel asset near 100", () => {
    expect(
      eventRisk({
        severity: 10,
        evidence: "confirmed",
        assetCriticality: 5,
        exploitability: 1,
        controls: 0,
      }),
    ).toBe(100);
  });
  it("reduces risk for weak evidence and strong controls", () => {
    const base = { severity: 8, assetCriticality: 4, exploitability: 0.5 } as const;
    const strong = eventRisk({ ...base, evidence: "confirmed", controls: 0 });
    const weak = eventRisk({ ...base, evidence: "unverified", controls: 1 });
    expect(weak).toBeLessThan(strong / 4);
  });
  it("combines independent risks without exceeding 100", () => {
    expect(combineRisk([])).toBe(0);
    expect(combineRisk([50, 50])).toBe(75);
    expect(combineRisk([100, 30])).toBe(100);
  });
  it("is zero, not invented, when there are no security events", () => {
    expect(summarizeCyberRisk([], new Set()).score).toBe(0);
  });
  it("drops resolved incidents from the open score", () => {
    const cyber = sampleEvents.filter((e) => e.category === "Cybersecurity");
    const all = summarizeCyberRisk(cyber, new Set());
    const fewer = summarizeCyberRisk(cyber, new Set([cyber[0]!.id]));
    expect(fewer.score).toBeLessThan(all.score);
    expect(fewer.open).toBe(all.open - 1);
  });
});
