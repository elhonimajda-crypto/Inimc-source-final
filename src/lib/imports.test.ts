import { expect, it } from "vitest";
import { parseSecurityImport } from "./imports";
import { weatherSeverity } from "./weather";
const event = {
  id: "LOG-001",
  title: "Security evidence",
  lat: 32.8872,
  lng: 13.1913,
  location: "Tripoli",
  severity: "Medium",
  timestamp: "2026-11-29T14:00:00Z",
};
it("requires authorization for security imports", () => {
  expect(() => parseSecurityImport(JSON.stringify([event]), "logs.json", false)).toThrow(
    "authorized",
  );
});
it("labels imported logs as connected evidence and validates geographic scope", () => {
  expect(parseSecurityImport(JSON.stringify([event]), "logs.json", true)[0]?.source).toBe(
    "Connected Security Data",
  );
  expect(() =>
    parseSecurityImport(JSON.stringify([{ ...event, lat: 36.8, lng: 10.18 }]), "logs.json", true),
  ).toThrow("outside Libya");
});
it("parses quoted CSV fields using a maintained parser", () => {
  const csv =
    'id,title,lat,lng,location,severity,timestamp\nLOG-001,"Traffic, unusual",32.8872,13.1913,Tripoli,Medium,2026-11-29T14:00:00Z';
  expect(parseSecurityImport(csv, "logs.csv", true)[0]?.title).toBe("Traffic, unusual");
});
it("rejects duplicate log IDs", () => {
  expect(() => parseSecurityImport(JSON.stringify([event, event]), "logs.json", true)).toThrow(
    "Duplicate",
  );
});
it("uses deterministic weather severity thresholds", () => {
  expect(weatherSeverity(40, 0)).toBe("High");
  expect(weatherSeverity(20, 70)).toBe("High");
  expect(weatherSeverity(35, 0)).toBe("Medium");
  expect(weatherSeverity(20, 40)).toBe("Medium");
  expect(weatherSeverity(20, 10)).toBe("Low");
});
