// Gathers every live source on the server, with caching, one retry and an honest status per source.
// Keys stay on the server: NASA_FIRMS_MAP_KEY is read from the project's Secrets.
import { createServerFn } from "@tanstack/react-start";
import type { MonitoringEvent } from "@/lib/monitoring";
import { fetchFirms } from "./firms";
import { fetchGdacs } from "./gdacs";
import { fetchForecasts, forecastToEvent, type CityForecast } from "./forecast";

export type ConnectionStatus = "Connected" | "Disconnected" | "Delayed" | "Error";
export interface SourceState {
  id: "firms" | "gdacs" | "open-meteo" | "osint-news" | "osint-facebook";
  name: string;
  status: ConnectionStatus;
  checkedAt: string;
  lastSuccessAt: string | null;
  count: number;
  message: string;
}
export interface LiveData {
  events: MonitoringEvent[];
  forecasts: CityForecast[];
  sources: SourceState[];
  generatedAt: string;
}

interface CacheEntry<T> {
  value: T;
  at: number;
}
const cache = new Map<string, CacheEntry<unknown>>();
const lastError = new Map<string, string>();

async function withRetry<T>(fn: () => Promise<T>, tries = 2): Promise<T> {
  let error: unknown;
  for (let i = 0; i < tries; i++) {
    try {
      return await fn();
    } catch (e) {
      error = e;
      if (i < tries - 1) await new Promise((r) => setTimeout(r, 1500 * (i + 1)));
    }
  }
  throw error;
}

/**
 * Serves from cache within `ttl`; refreshes after that. When a refresh fails and an older
 * result exists, the old result is kept and the source is reported as Delayed, not Connected.
 */
export async function cached<T>(
  key: string,
  ttlMs: number,
  load: () => Promise<T>,
  now = Date.now(),
  tries = 2,
): Promise<{ value: T | null; fresh: boolean; at: number | null; error?: string }> {
  const hit = cache.get(key) as CacheEntry<T> | undefined;
  if (hit && now - hit.at < ttlMs) return { value: hit.value, fresh: true, at: hit.at };
  try {
    const value = await withRetry(load, tries);
    cache.set(key, { value, at: now });
    lastError.delete(key);
    return { value, fresh: true, at: now };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    console.error(`[live] ${key} failed`, message);
    lastError.set(key, message);
    return { value: hit?.value ?? null, fresh: false, at: hit?.at ?? null, error: message };
  }
}

function state(
  id: SourceState["id"],
  name: string,
  r: { value: unknown[] | null; fresh: boolean; at: number | null; error?: string },
  okMessage: string,
): SourceState {
  const checkedAt = new Date().toISOString();
  const lastSuccessAt = r.at ? new Date(r.at).toISOString() : null;
  const count = r.value?.length ?? 0;
  if (r.fresh)
    return { id, name, status: "Connected", checkedAt, lastSuccessAt, count, message: okMessage };
  if (r.value)
    return {
      id,
      name,
      status: "Delayed",
      checkedAt,
      lastSuccessAt,
      count,
      message: `Showing the last successful import. ${r.error ?? ""}`.trim(),
    };
  return {
    id,
    name,
    status: "Error",
    checkedAt,
    lastSuccessAt,
    count: 0,
    message: r.error ?? "Unavailable",
  };
}

export async function collectLiveData(env: { firmsKey?: string | undefined }): Promise<LiveData> {
  const [fires, alerts, outlook] = await Promise.all([
    env.firmsKey
      ? cached("firms", 30 * 60_000, () => fetchFirms(env.firmsKey!, 2))
      : Promise.resolve(null),
    cached("gdacs", 30 * 60_000, () => fetchGdacs(30), Date.now(), 1),
    cached("forecast", 60 * 60_000, () => fetchForecasts()),
  ]);
  const sources: SourceState[] = [
    fires
      ? state("firms", "NASA FIRMS", fires, "VIIRS active fires, last 48 hours")
      : {
          id: "firms",
          name: "NASA FIRMS",
          status: "Disconnected",
          checkedAt: new Date().toISOString(),
          lastSuccessAt: null,
          count: 0,
          message: "Add the free NASA_FIRMS_MAP_KEY secret to connect.",
        },
    state("gdacs", "GDACS", alerts, "Official disaster alerts touching Libya, last 30 days"),
    state(
      "open-meteo",
      "Open-Meteo + GloFAS",
      outlook,
      "Current weather and 7-day outlook for 19 cities",
    ),
  ];
  const forecasts = outlook.value ?? [];
  const events = [
    ...(fires?.value ?? []),
    ...(alerts.value ?? []),
    ...forecasts.map(forecastToEvent).filter((e): e is MonitoringEvent => e !== null),
  ];
  return { events, forecasts, sources, generatedAt: new Date().toISOString() };
}

export const getLiveData = createServerFn({ method: "GET" }).handler(async (): Promise<LiveData> =>
  collectLiveData({ firmsKey: process.env["NASA_FIRMS_MAP_KEY"] }),
);
