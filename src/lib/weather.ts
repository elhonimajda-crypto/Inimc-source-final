import { z } from "zod";
import { identifyRegion, isInLibya, type MonitoringEvent } from "./monitoring";
const response = z.object({
  current: z.object({
    time: z.string(),
    temperature_2m: z.number(),
    wind_speed_10m: z.number(),
    weather_code: z.number(),
  }),
});
export function weatherSeverity(temperature: number, wind: number): MonitoringEvent["severity"] {
  return temperature >= 40 || wind >= 70
    ? "High"
    : temperature >= 35 || wind >= 40
      ? "Medium"
      : "Low";
}
export async function fetchLibyaWeather(): Promise<MonitoringEvent[]> {
  const cities = [
    { name: "Tripoli", ar: "طرابلس", lat: 32.8872, lng: 13.1913 },
    { name: "Benghazi", ar: "بنغازي", lat: 32.1194, lng: 20.0868 },
    { name: "Sabha", ar: "سبها", lat: 27.0377, lng: 14.4283 },
  ];
  return Promise.all(
    cities.map(async (c) => {
      if (!isInLibya(c.lat, c.lng)) throw new Error("Invalid forecast location");
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${c.lat}&longitude=${c.lng}&current=temperature_2m,wind_speed_10m,weather_code&timezone=UTC`;
      const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
      if (!res.ok) throw new Error("Weather source unavailable");
      const { current } = response.parse(await res.json());
      return {
        id: `LIVE-WEATHER-${c.name}`,
        title: "Current weather observation",
        titleAr: "رصد الطقس الحالي",
        location: c.name,
        locationAr: c.ar,
        lat: c.lat,
        lng: c.lng,
        region: identifyRegion(c.lat, c.lng),
        category: "Weather" as const,
        source: "Live API Data" as const,
        severity: weatherSeverity(current.temperature_2m, current.wind_speed_10m),
        value: current.temperature_2m,
        timestamp: `${current.time}Z`,
        detail: `Open-Meteo model observation: ${current.temperature_2m} °C; wind ${current.wind_speed_10m} km/h; WMO weather code ${current.weather_code}. This is modeled weather data, not a verified disaster alert.`,
        detailAr: `رصد نموذجي من Open-Meteo: ${current.temperature_2m} °م؛ الرياح ${current.wind_speed_10m} كم/ساعة؛ رمز الطقس ${current.weather_code}. هذه بيانات طقس نموذجية وليست تنبيه كارثة مؤكداً.`,
      };
    }),
  );
}
export const sourceConfiguration = [
  {
    id: "open-meteo",
    name: "Open-Meteo",
    endpoint: "https://api.open-meteo.com/v1/forecast",
    credentialRequired: false,
  },
  {
    id: "firms",
    name: "NASA FIRMS",
    endpoint: "https://firms.modaps.eosdis.nasa.gov/api/",
    credentialRequired: true,
  },
  {
    id: "gdacs",
    name: "GDACS",
    endpoint: "https://www.gdacs.org/xml/rss.xml",
    credentialRequired: false,
  },
];
