import type { MonitoringEvent } from "@/lib/monitoring";
import { distanceKm, findPlace } from "@/lib/assistant/places";

export interface EventFilters {
  region: string; // "All" | Region
  category: string; // "All" | Category
  severity: string; // "All" | "High" | "Medium" | "Low"
  city: string; // "All" | place name
  from: string; // "" | YYYY-MM-DD (UTC, inclusive)
  to: string; // "" | YYYY-MM-DD (UTC, inclusive)
}
export const noFilters: EventFilters = {
  region: "All",
  category: "All",
  severity: "All",
  city: "All",
  from: "",
  to: "",
};
/** Events within this distance of a city count as "in" that city. */
export const CITY_RADIUS_KM = 60;

export function filterEvents(events: MonitoringEvent[], f: EventFilters): MonitoringEvent[] {
  const city = f.city === "All" ? undefined : findPlace(f.city);
  return events.filter((e) => {
    if (f.region !== "All" && e.region !== f.region) return false;
    if (f.category !== "All" && e.category !== f.category) return false;
    if (f.severity !== "All" && e.severity !== f.severity) return false;
    if (city && distanceKm(e.lat, e.lng, city.lat, city.lng) > CITY_RADIUS_KM) return false;
    const day = e.timestamp.slice(0, 10);
    if (f.from && day < f.from) return false;
    if (f.to && day > f.to) return false;
    return true;
  });
}
