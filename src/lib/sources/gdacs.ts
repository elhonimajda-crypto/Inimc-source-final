// GDACS (UN / EU JRC) official disaster alerts touching Libya: floods, wildfires, cyclones,
// droughts and earthquakes. Free, no key. https://www.gdacs.org/gdacsapi/swagger/index.html
import { z } from "zod";
import { identifyRegion, isInLibya, type Category, type MonitoringEvent } from "@/lib/monitoring";
import { nearestPlace } from "@/lib/assistant/places";

const feature = z.object({
  geometry: z.object({ type: z.string(), coordinates: z.array(z.number()).min(2) }).nullable(),
  properties: z.object({
    eventtype: z.string(),
    eventid: z.number(),
    episodeid: z.number().optional(),
    name: z.string().optional().default(""),
    htmldescription: z.string().optional().default(""),
    alertlevel: z.string().optional().default("Green"),
    iso3: z.string().optional().default(""),
    country: z.string().optional().default(""),
    fromdate: z.string(),
    todate: z.string().optional().default(""),
    datemodified: z.string().optional().default(""),
    iscurrent: z.string().optional().default("true"),
    url: z.object({ report: z.string().optional() }).partial().optional(),
    affectedcountries: z
      .array(z.object({ iso3: z.string().optional() }).passthrough())
      .optional()
      .default([]),
  }),
});
const collection = z.object({ features: z.array(z.unknown()) });

const typeInfo: Record<string, { category: Category; en: string; ar: string; km: number }> = {
  FL: { category: "Disaster", en: "Flood alert", ar: "إنذار فيضان", km: 60 },
  WF: { category: "Wildfire", en: "Wildfire alert", ar: "إنذار حريق", km: 20 },
  TC: { category: "Weather", en: "Tropical cyclone alert", ar: "إنذار إعصار", km: 150 },
  DR: { category: "Disaster", en: "Drought alert", ar: "إنذار جفاف", km: 200 },
  EQ: { category: "Disaster", en: "Earthquake alert", ar: "إنذار زلزال", km: 50 },
  VO: { category: "Disaster", en: "Volcano alert", ar: "إنذار بركان", km: 30 },
};
const levelSeverity: Record<string, MonitoringEvent["severity"]> = {
  Red: "High",
  Orange: "Medium",
  Green: "Low",
};
const utc = (s: string) => (s && !s.endsWith("Z") ? `${s}Z` : s);

export function gdacsToEvents(json: unknown, importedAt: string): MonitoringEvent[] {
  const out: MonitoringEvent[] = [];
  for (const raw of collection.parse(json).features) {
    const parsed = feature.safeParse(raw);
    if (!parsed.success || !parsed.data.geometry) continue;
    const p = parsed.data.properties;
    const [lng, lat] = parsed.data.geometry.coordinates as [number, number];
    const touchesLibya =
      p.iso3 === "LBY" || p.affectedcountries.some((c) => c.iso3 === "LBY") || isInLibya(lat, lng);
    if (!touchesLibya) continue;
    const info = typeInfo[p.eventtype] ?? {
      category: "Disaster" as const,
      en: "Disaster alert",
      ar: "إنذار كارثة",
      km: 50,
    };
    // Event centroids can sit just outside the border; pin those to the nearest Libyan city.
    const inside = isInLibya(lat, lng);
    const place = nearestPlace(lat, lng);
    const pin = inside || !place ? { lat, lng } : { lat: place.place.lat, lng: place.place.lng };
    const observedAt = utc(p.fromdate);
    out.push({
      id: `GDACS-${p.eventtype}-${p.eventid}-${p.episodeid ?? 0}`,
      title: `${info.en} (GDACS ${p.alertlevel})`,
      titleAr: `${info.ar} (GDACS ${p.alertlevel})`,
      category: info.category,
      kind: "official-warning",
      lat: pin.lat,
      lng: pin.lng,
      location: place?.place.name ?? (p.country || "Libya"),
      locationAr: place?.place.ar ?? "ليبيا",
      region: identifyRegion(pin.lat, pin.lng),
      severity: levelSeverity[p.alertlevel] ?? "Low",
      source: "Live API Data",
      provider: "GDACS (UN / European Commission JRC)",
      ...(p.url?.report ? { providerUrl: p.url.report } : {}),
      observedAt,
      importedAt,
      updatedAt: utc(p.datemodified) || observedAt,
      ...(p.todate ? { validUntil: utc(p.todate) } : {}),
      timestamp: observedAt,
      confidence: `GDACS ${p.alertlevel}`,
      radiusKm: info.km,
      detail: `${p.name || info.en}. ${p.htmldescription.replace(/<[^>]+>/g, "")} Official GDACS alert level ${p.alertlevel}${p.iscurrent === "true" ? ", current" : ", past"}.`,
      detailAr: `${info.ar} صادر عن نظام GDACS الدولي بمستوى ${p.alertlevel}${p.iscurrent === "true" ? "، ما زال سارياً" : "، منتهٍ"}. ${p.name}`,
    });
  }
  return out;
}

export async function fetchGdacs(days = 30, fetcher = fetch) {
  const to = new Date();
  const from = new Date(to.getTime() - days * 86_400_000);
  const d = (x: Date) => x.toISOString().slice(0, 10);
  const url = `https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH?eventlist=FL;WF;TC;DR;EQ&fromdate=${d(from)}&todate=${d(to)}&alertlevel=green;orange;red`;
  const res = await fetcher(url, {
    signal: AbortSignal.timeout(45_000),
    headers: { Accept: "application/json" },
  });
  if (res.status === 204) return [];
  if (!res.ok) throw new Error(`GDACS ${res.status}`);
  const text = await res.text();
  if (!text.trim()) return [];
  return gdacsToEvents(JSON.parse(text), new Date().toISOString());
}
