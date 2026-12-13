// NASA FIRMS active-fire detections (VIIRS, near real time) for Libya.
// API docs: https://firms.modaps.eosdis.nasa.gov/api/area/  — needs a free MAP_KEY.
import { identifyRegion, isInLibya, type MonitoringEvent } from "@/lib/monitoring";
import { nearestPlace } from "@/lib/assistant/places";

/** Libya bounding box as west,south,east,north; points are then checked against the real boundary. */
export const LIBYA_BBOX = "9.3,19.4,25.2,33.3";
export const FIRMS_SENSORS = [
  { id: "VIIRS_SNPP_NRT", label: "VIIRS S-NPP" },
  { id: "VIIRS_NOAA20_NRT", label: "VIIRS NOAA-20" },
] as const;

export interface FireDetection {
  lat: number;
  lng: number;
  acqDate: string; // YYYY-MM-DD (UTC)
  acqTime: string; // HHMM (UTC)
  satellite: string;
  confidence: string; // VIIRS: low / nominal / high
  frp: number; // fire radiative power, MW
  brightness: number; // kelvin
  daynight: string;
}

const confidenceWord: Record<string, string> = { l: "low", n: "nominal", h: "high" };

/** Parses FIRMS CSV by header name, so column order changes don't break it. */
export function parseFirmsCsv(csv: string): FireDetection[] {
  const lines = csv.trim().split(/\r?\n/);
  const header =
    lines
      .shift()
      ?.split(",")
      .map((h) => h.trim()) ?? [];
  if (!header.includes("latitude") || !header.includes("longitude")) {
    // FIRMS answers errors as plain text (e.g. "Invalid MAP_KEY.")
    throw new Error(
      `FIRMS: ${(lines[0] ?? header.join(",")).slice(0, 120) || "unexpected response"}`,
    );
  }
  const col = (row: string[], name: string) => row[header.indexOf(name)]?.trim() ?? "";
  const out: FireDetection[] = [];
  for (const line of lines) {
    const row = line.split(",");
    const lat = Number(col(row, "latitude"));
    const lng = Number(col(row, "longitude"));
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const conf = col(row, "confidence");
    out.push({
      lat,
      lng,
      acqDate: col(row, "acq_date"),
      acqTime: col(row, "acq_time").padStart(4, "0"),
      satellite: col(row, "satellite"),
      confidence: confidenceWord[conf.toLowerCase()] ?? conf,
      frp: Number(col(row, "frp")) || 0,
      brightness: Number(col(row, "bright_ti4") || col(row, "brightness")) || 0,
      daynight: col(row, "daynight"),
    });
  }
  return out;
}

/** Severity from fire radiative power and confidence (documented in docs/methodology.md). */
export function fireSeverity(d: FireDetection): MonitoringEvent["severity"] {
  if (d.confidence === "low") return "Low";
  if (d.frp >= 50) return "High";
  if (d.frp >= 10 || d.confidence === "high") return "Medium";
  return "Low";
}

export function fireToEvent(
  d: FireDetection,
  sensorLabel: string,
  importedAt: string,
): MonitoringEvent | null {
  if (!isInLibya(d.lat, d.lng)) return null;
  const observedAt = `${d.acqDate}T${d.acqTime.slice(0, 2)}:${d.acqTime.slice(2)}:00Z`;
  if (Number.isNaN(Date.parse(observedAt))) return null;
  const place = nearestPlace(d.lat, d.lng);
  const near = place ? `${Math.round(place.km)} km from ${place.place.name}` : "Libya";
  const nearAr = place ? `على بعد ${Math.round(place.km)} كم من ${place.place.ar}` : "ليبيا";
  return {
    // Same detection from the same satellite pass always gets the same id (de-duplication).
    id: `FIRMS-${d.satellite || sensorLabel}-${d.acqDate}-${d.acqTime}-${d.lat.toFixed(4)}-${d.lng.toFixed(4)}`,
    title: "Satellite thermal hotspot",
    titleAr: "نقطة حرارية رصدها القمر الصناعي",
    category: "Wildfire",
    kind: "observed",
    lat: d.lat,
    lng: d.lng,
    location: near,
    locationAr: nearAr,
    region: identifyRegion(d.lat, d.lng),
    severity: fireSeverity(d),
    source: "Live API Data",
    provider: `NASA FIRMS (${sensorLabel})`,
    providerUrl: `https://firms.modaps.eosdis.nasa.gov/map/#d:24hrs;@${d.lng.toFixed(3)},${d.lat.toFixed(3)},11z`,
    confidence: d.confidence,
    observedAt,
    importedAt,
    updatedAt: importedAt,
    timestamp: observedAt,
    value: d.frp,
    radiusKm: 0.375,
    detail: `${sensorLabel} detected a thermal anomaly (fire radiative power ${d.frp} MW, ${d.daynight === "N" ? "night" : "day"} pass, confidence ${d.confidence}). A hotspot can be a wildfire, a gas flare or another heat source; verify on the ground.`,
    detailAr: `رصد ${sensorLabel} شذوذاً حرارياً (قدرة إشعاعية ${d.frp} ميغاواط، مرور ${d.daynight === "N" ? "ليلي" : "نهاري"}، ثقة ${d.confidence}). قد تكون النقطة حريقاً أو شعلة غاز أو مصدر حرارة آخر؛ يلزم التحقق الميداني.`,
  };
}

export async function fetchFirms(mapKey: string, days = 2, fetcher = fetch) {
  const importedAt = new Date().toISOString();
  const seen = new Set<string>();
  const events: MonitoringEvent[] = [];
  for (const sensor of FIRMS_SENSORS) {
    const url = `https://firms.modaps.eosdis.nasa.gov/api/area/csv/${encodeURIComponent(mapKey)}/${sensor.id}/${LIBYA_BBOX}/${days}`;
    const res = await fetcher(url, { signal: AbortSignal.timeout(30_000) });
    const text = await res.text();
    if (!res.ok) throw new Error(`FIRMS ${res.status}: ${text.slice(0, 120)}`);
    for (const d of parseFirmsCsv(text)) {
      const e = fireToEvent(d, sensor.label, importedAt);
      if (e && !seen.has(e.id)) {
        seen.add(e.id);
        events.push(e);
      }
    }
  }
  return events.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}
