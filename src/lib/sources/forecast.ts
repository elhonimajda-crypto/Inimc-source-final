// Weather and flood outlook for Libyan cities.
// - Open-Meteo forecast API (ECMWF / DWD / NOAA blend): current conditions + 7 days. Free, no key.
// - Open-Meteo flood API = Copernicus GloFAS river discharge. Free, no key.
// The warning level is LNIMC's own model output (see docs/methodology.md), never an official warning.
import { z } from "zod";
import { identifyRegion, type MonitoringEvent } from "@/lib/monitoring";
import { libyanPlaces, type Place } from "@/lib/assistant/places";

export type WarningLevel = "low" | "medium" | "high" | "critical";
export const levelRank: Record<WarningLevel, number> = { low: 0, medium: 1, high: 2, critical: 3 };
export const levelArabic: Record<WarningLevel, string> = {
  low: "منخفض",
  medium: "متوسط",
  high: "مرتفع",
  critical: "حرج",
};

export interface DailyOutlook {
  date: string;
  precipitationMm: number;
  precipitationProbability: number | null;
  tempMax: number;
  tempMin: number;
  windMaxKmh: number;
}
export interface CityForecast {
  place: Place;
  current: {
    time: string;
    temperature: number;
    humidity: number;
    windKmh: number;
    pressureHpa: number;
    weatherCode: number;
  };
  daily: DailyOutlook[];
  discharge?: { forecastMax: number; baselineP95: number };
  level: WarningLevel;
  reasons: [string, string][];
  issuedAt: string;
  validUntil: string;
}

const num = z.number().nullable();
const forecastSchema = z.object({
  current: z.object({
    time: z.string(),
    temperature_2m: z.number(),
    relative_humidity_2m: z.number(),
    wind_speed_10m: z.number(),
    surface_pressure: z.number(),
    weather_code: z.number(),
  }),
  daily: z.object({
    time: z.array(z.string()),
    precipitation_sum: z.array(num),
    precipitation_probability_max: z.array(num),
    temperature_2m_max: z.array(num),
    temperature_2m_min: z.array(num),
    wind_speed_10m_max: z.array(num),
  }),
});
const floodSchema = z.object({
  daily: z.object({ time: z.array(z.string()), river_discharge: z.array(num) }),
});

const bump = (l: WarningLevel, by: number): WarningLevel =>
  (["low", "medium", "high", "critical"] as const)[
    Math.max(0, Math.min(3, levelRank[l] + by))
  ] as WarningLevel;
const atLeast = (a: WarningLevel, b: WarningLevel) => (levelRank[a] >= levelRank[b] ? a : b);

/** Documented thresholds; see docs/methodology.md. */
export function assessOutlook(
  daily: DailyOutlook[],
  discharge?: { forecastMax: number; baselineP95: number },
): { level: WarningLevel; reasons: [string, string][] } {
  let level: WarningLevel = "low";
  const reasons: [string, string][] = [];
  daily.forEach((d, i) => {
    let rain: WarningLevel =
      d.precipitationMm >= 60
        ? "critical"
        : d.precipitationMm >= 30
          ? "high"
          : d.precipitationMm >= 10
            ? "medium"
            : "low";
    // A forecast the model itself rates unlikely is lowered one step.
    if (rain !== "low" && d.precipitationProbability !== null && d.precipitationProbability < 30)
      rain = bump(rain, -1);
    if (rain !== "low")
      reasons.push([
        `${d.precipitationMm} mm of rain forecast on ${d.date} (${d.precipitationProbability ?? "?"}% chance)`,
        `أمطار متوقعة ${d.precipitationMm} مم يوم ${d.date} (احتمال ${d.precipitationProbability ?? "?"}%)`,
      ]);
    level = atLeast(level, rain);
    const three = daily.slice(i, i + 3).reduce((s, x) => s + x.precipitationMm, 0);
    const acc: WarningLevel = three >= 100 ? "critical" : three >= 50 ? "high" : "low";
    if (acc !== "low" && levelRank[acc] > levelRank[rain]) {
      reasons.push([
        `${Math.round(three)} mm over three days from ${d.date}`,
        `${Math.round(three)} مم خلال ثلاثة أيام ابتداءً من ${d.date}`,
      ]);
      level = atLeast(level, acc);
    }
    const wind: WarningLevel =
      d.windMaxKmh >= 100
        ? "critical"
        : d.windMaxKmh >= 80
          ? "high"
          : d.windMaxKmh >= 60
            ? "medium"
            : "low";
    if (wind !== "low") {
      reasons.push([
        `Wind up to ${d.windMaxKmh} km/h on ${d.date}`,
        `رياح حتى ${d.windMaxKmh} كم/س يوم ${d.date}`,
      ]);
      level = atLeast(level, wind);
    }
    if (d.tempMax >= 45) {
      reasons.push([`${d.tempMax} °C heat on ${d.date}`, `حرارة ${d.tempMax} °م يوم ${d.date}`]);
      level = atLeast(level, "high");
    }
  });
  if (discharge && discharge.forecastMax >= 5) {
    const ratio = discharge.forecastMax / Math.max(discharge.baselineP95, 0.5);
    // River discharge alone never reaches "critical": GloFAS is coarse for Libya's wadis,
    // so a critical level needs the rain signal too.
    const river: WarningLevel =
      ratio >= 5 && discharge.forecastMax >= 20 ? "high" : ratio >= 3 ? "medium" : "low";
    if (river !== "low") {
      reasons.push([
        `GloFAS river discharge ${discharge.forecastMax} m³/s, ${ratio.toFixed(1)}× the 90-day high`,
        `تصريف الأودية في GloFAS ${discharge.forecastMax} م³/ث، ${ratio.toFixed(1)} ضعف أعلى قيمة في 90 يوماً`,
      ]);
      level = atLeast(level, river);
    }
  }
  return { level, reasons };
}

function p95(values: number[]) {
  const v = values.filter(Number.isFinite).sort((a, b) => a - b);
  return v.length ? (v[Math.floor(0.95 * (v.length - 1))] ?? 0) : 0;
}

export async function fetchForecasts(
  places = libyanPlaces,
  fetcher = fetch,
): Promise<CityForecast[]> {
  const lat = places.map((p) => p.lat).join(",");
  const lng = places.map((p) => p.lng).join(",");
  const weatherUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}` +
    `&current=temperature_2m,relative_humidity_2m,wind_speed_10m,surface_pressure,weather_code` +
    `&daily=precipitation_sum,precipitation_probability_max,temperature_2m_max,temperature_2m_min,wind_speed_10m_max` +
    `&forecast_days=7&timezone=UTC`;
  const floodUrl = `https://flood-api.open-meteo.com/v1/flood?latitude=${lat}&longitude=${lng}&daily=river_discharge&past_days=90&forecast_days=7`;
  const [w, f] = await Promise.all([
    fetcher(weatherUrl, { signal: AbortSignal.timeout(30_000) }),
    fetcher(floodUrl, { signal: AbortSignal.timeout(30_000) }).catch(() => null),
  ]);
  if (!w.ok) throw new Error(`Open-Meteo ${w.status}`);
  const wj = (await w.json()) as unknown;
  const weather = (Array.isArray(wj) ? wj : [wj]).map((x) => forecastSchema.parse(x));
  let flood: (z.infer<typeof floodSchema> | null)[] = [];
  if (f?.ok) {
    const fj = (await f.json()) as unknown;
    flood = (Array.isArray(fj) ? fj : [fj]).map((x) => floodSchema.safeParse(x).data ?? null);
  }
  const issuedAt = new Date().toISOString();
  const today = issuedAt.slice(0, 10);
  return places.map((place, i) => {
    const wx = weather[i];
    if (!wx) throw new Error("Open-Meteo returned fewer locations than requested");
    const daily: DailyOutlook[] = wx.daily.time.map((date, k) => ({
      date,
      precipitationMm: wx.daily.precipitation_sum[k] ?? 0,
      precipitationProbability: wx.daily.precipitation_probability_max[k] ?? null,
      tempMax: wx.daily.temperature_2m_max[k] ?? 0,
      tempMin: wx.daily.temperature_2m_min[k] ?? 0,
      windMaxKmh: wx.daily.wind_speed_10m_max[k] ?? 0,
    }));
    let discharge: CityForecast["discharge"];
    const fl = flood[i];
    if (fl) {
      const past: number[] = [];
      const next: number[] = [];
      fl.daily.time.forEach((d, k) => {
        const v = fl.daily.river_discharge[k];
        if (v === null || v === undefined) return;
        (d < today ? past : next).push(v);
      });
      if (next.length) discharge = { forecastMax: Math.max(...next), baselineP95: p95(past) };
    }
    const { level, reasons } = assessOutlook(daily, discharge);
    const last = daily.at(-1)?.date ?? today;
    return {
      place,
      current: {
        time: `${wx.current.time}Z`,
        temperature: wx.current.temperature_2m,
        humidity: wx.current.relative_humidity_2m,
        windKmh: wx.current.wind_speed_10m,
        pressureHpa: wx.current.surface_pressure,
        weatherCode: wx.current.weather_code,
      },
      daily,
      ...(discharge ? { discharge } : {}),
      level,
      reasons,
      issuedAt,
      validUntil: `${last}T23:59:59Z`,
    };
  });
}

/** Only medium and above become map events, labelled as model forecasts. */
export function forecastToEvent(f: CityForecast): MonitoringEvent | null {
  if (f.level === "low") return null;
  const flood = f.reasons.some(([en]) => /rain|discharge|mm/.test(en));
  return {
    id: `FORECAST-${f.place.name}-${f.issuedAt.slice(0, 10)}`,
    title: `${flood ? "Heavy rain / flood risk" : "Severe weather risk"}: ${f.level}`,
    titleAr: `${flood ? "خطر أمطار غزيرة أو فيضان" : "خطر طقس شديد"}: ${levelArabic[f.level]}`,
    category: flood ? "Disaster" : "Weather",
    kind: "forecast",
    lat: f.place.lat,
    lng: f.place.lng,
    location: f.place.name,
    locationAr: f.place.ar,
    region: identifyRegion(f.place.lat, f.place.lng),
    severity: f.level === "critical" || f.level === "high" ? "High" : "Medium",
    source: "Live API Data",
    provider: "LNIMC outlook from Open-Meteo + Copernicus GloFAS",
    providerUrl: "https://open-meteo.com/",
    observedAt: f.issuedAt,
    importedAt: f.issuedAt,
    updatedAt: f.issuedAt,
    validUntil: f.validUntil,
    timestamp: f.issuedAt,
    confidence: `model forecast, level ${f.level}`,
    radiusKm: f.level === "critical" ? 40 : f.level === "high" ? 30 : 20,
    detail: `Probabilistic outlook, not an official warning and not an observed flood. ${f.reasons.map((r) => r[0]).join("; ")}.`,
    detailAr: `توقع احتمالي، ليس تحذيراً رسمياً ولا فيضاناً مرصوداً. ${f.reasons.map((r) => r[1]).join("؛ ")}.`,
  };
}
