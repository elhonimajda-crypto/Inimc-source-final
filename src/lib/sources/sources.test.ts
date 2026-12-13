import { describe, expect, it, vi } from "vitest";
import { isInLibya } from "@/lib/monitoring";
import { fireSeverity, fireToEvent, parseFirmsCsv } from "./firms";
import { gdacsToEvents } from "./gdacs";
import { assessOutlook, type DailyOutlook } from "./forecast";
import { cached, collectLiveData } from "./live.functions";

const csv = `latitude,longitude,bright_ti4,scan,track,acq_date,acq_time,satellite,instrument,confidence,version,bright_ti5,frp,daynight
32.7612,21.7401,345.2,0.39,0.36,2026-12-12,1148,N,VIIRS,n,2.0NRT,295.1,12.4,D
32.7612,21.7401,345.2,0.39,0.36,2026-12-12,1148,N,VIIRS,n,2.0NRT,295.1,12.4,D
36.8,10.1,330,0.4,0.4,2026-12-12,1148,N,VIIRS,h,2.0NRT,290,60,D`;

const day = (over: Partial<DailyOutlook>): DailyOutlook => ({
  date: "2026-12-14",
  precipitationMm: 0,
  precipitationProbability: 80,
  tempMax: 20,
  tempMin: 10,
  windMaxKmh: 20,
  ...over,
});

describe("NASA FIRMS", () => {
  it("parses detections and keeps only points inside Libya", () => {
    const rows = parseFirmsCsv(csv);
    expect(rows).toHaveLength(3);
    const events = rows.map((r) => fireToEvent(r, "VIIRS S-NPP", "2026-12-12T12:00:00Z"));
    expect(events[2]).toBeNull(); // Tunisia
    expect(events[0]?.observedAt).toBe("2026-12-12T11:48:00Z");
    expect(events[0]?.importedAt).toBe("2026-12-12T12:00:00Z");
    expect(events[0]?.kind).toBe("observed");
    expect(events[0]?.id).toBe(events[1]?.id); // same pass → same id → de-duplicated
  });

  it("reports the provider's error text instead of inventing data", () => {
    expect(() => parseFirmsCsv("Invalid MAP_KEY.")).toThrow(/Invalid MAP_KEY/);
  });

  it("grades severity from fire power and confidence", () => {
    const [d] = parseFirmsCsv(csv);
    expect(fireSeverity({ ...d!, frp: 80 })).toBe("High");
    expect(fireSeverity({ ...d!, frp: 80, confidence: "low" })).toBe("Low");
  });
});

describe("GDACS", () => {
  const feature = (iso3: string, coordinates: number[]) => ({
    type: "Feature",
    geometry: { type: "Point", coordinates },
    properties: {
      eventtype: "FL",
      eventid: 1,
      episodeid: 2,
      name: "Flood",
      alertlevel: "Orange",
      iso3,
      fromdate: "2026-12-10T00:00:00",
      todate: "2026-12-12T00:00:00",
      datemodified: "2026-12-11T00:00:00",
      affectedcountries: [],
    },
  });
  it("keeps Libyan alerts as official warnings and drops others", () => {
    const events = gdacsToEvents(
      { features: [feature("LBY", [22.6, 32.7]), feature("EGY", [31, 30])] },
      "2026-12-12T00:00:00Z",
    );
    expect(events).toHaveLength(1);
    expect(events[0]?.kind).toBe("official-warning");
    expect(events[0]?.severity).toBe("Medium");
    expect(events[0]?.validUntil).toBe("2026-12-12T00:00:00Z");
    expect(isInLibya(events[0]!.lat, events[0]!.lng)).toBe(true);
  });
});

describe("weather and flood outlook", () => {
  it("is low on a calm week", () => {
    expect(assessOutlook([day({}), day({})]).level).toBe("low");
  });
  it("rates heavy rain and multi-day accumulation", () => {
    expect(assessOutlook([day({ precipitationMm: 35 })]).level).toBe("high");
    expect(
      assessOutlook([
        day({ precipitationMm: 40 }),
        day({ precipitationMm: 40 }),
        day({ precipitationMm: 40 }),
      ]).level,
    ).toBe("critical");
  });
  it("lowers forecasts the model rates unlikely", () => {
    expect(assessOutlook([day({ precipitationMm: 35, precipitationProbability: 10 })]).level).toBe(
      "medium",
    );
  });
  it("uses river discharge against the recent high", () => {
    expect(assessOutlook([day({})], { forecastMax: 40, baselineP95: 5 }).level).toBe("high");
    expect(assessOutlook([day({})], { forecastMax: 6, baselineP95: 1 }).level).toBe("medium");
    expect(assessOutlook([day({})], { forecastMax: 1, baselineP95: 0.01 }).level).toBe("low");
  });
});

describe("source status", () => {
  it("reports Delayed, never Connected, when only an old result is available", async () => {
    await cached("t", 1000, async () => [1], 0);
    const r = await cached("t", 1000, () => Promise.reject(new Error("down")), 5000);
    expect(r).toMatchObject({ value: [1], fresh: false, error: "down" });
  });
  it("marks FIRMS Disconnected without a key", async () => {
    // Network-free: every request fails at once, so only the FIRMS status matters here.
    vi.stubGlobal("fetch", () => Promise.reject(new Error("offline")));
    try {
      const data = await collectLiveData({});
      expect(data.sources.find((s) => s.id === "firms")?.status).toBe("Disconnected");
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
