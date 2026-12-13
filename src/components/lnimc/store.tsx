import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import {
  sampleEvents,
  eventKind,
  type MonitoringEvent,
  type Language,
  type Analysis,
  type AuditEntry,
} from "@/lib/monitoring";
import { orchestrate } from "@/lib/agents/orchestrator";
import { getLiveData, type SourceState } from "@/lib/sources/live.functions";
import type { CityForecast } from "@/lib/sources/forecast";
import { getIntelligence, type IntelResult } from "@/lib/osint/intelligence.functions";

/** "live" shows only real sources; "demo" adds the labelled sample scenarios for training. */
export type DataMode = "live" | "demo";
/** How often the browser asks the server for fresh data (the server caches per source). */
export const LIVE_REFRESH_MS = 5 * 60_000;
/** The intelligence cycle is heavier (feeds + one AI call); the server caches it for an hour. */
export const INTEL_REFRESH_MS = 30 * 60_000;

interface Store {
  language: Language;
  setLanguage: (l: Language) => void;
  t: (en: string, ar: string) => string;
  /** Everything on screen: live sources + field reports and imports (+ samples in demo mode). */
  events: MonitoringEvent[];
  /** Changes field reports and imported events only; live events come from the sources. */
  setEvents: React.Dispatch<React.SetStateAction<MonitoringEvent[]>>;
  analyses: Analysis[];
  audit: AuditEntry[];
  run: () => Promise<void>;
  running: boolean;
  selected: MonitoringEvent | null;
  select: (e: MonitoringEvent | null) => void;
  approved: Set<string>;
  approve: (id: string) => void;
  addAudit: (entry: Omit<AuditEntry, "id" | "time">) => void;
  /** "live" when Open-Meteo answered, kept for older components. */
  weatherStatus: string;
  setWeatherStatus: (s: string) => void;
  dataMode: DataMode;
  setDataMode: (m: DataMode) => void;
  sources: SourceState[];
  forecasts: CityForecast[];
  liveUpdatedAt: string | null;
  liveLoading: boolean;
  refreshLive: () => Promise<void>;
  /** Open-source intelligence: news feeds and public Facebook pages, assessed per domain. */
  intel: IntelResult | null;
  intelLoading: boolean;
  refreshIntel: (force?: boolean) => Promise<void>;
}
const Context = createContext<Store | null>(null);

const isAlertWorthy = (e: MonitoringEvent) =>
  e.severity === "High" && ["observed", "official-warning", "forecast"].includes(eventKind(e));

export function MonitoringProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>("en");
  const [localEvents, setEvents] = useState<MonitoringEvent[]>([]);
  const [liveEvents, setLiveEvents] = useState<MonitoringEvent[]>([]);
  const [sources, setSources] = useState<SourceState[]>([]);
  const [forecasts, setForecasts] = useState<CityForecast[]>([]);
  const [liveUpdatedAt, setLiveUpdatedAt] = useState<string | null>(null);
  const [liveLoading, setLiveLoading] = useState(false);
  const [intel, setIntel] = useState<IntelResult | null>(null);
  const [intelLoading, setIntelLoading] = useState(false);
  const [dataMode, setDataModeState] = useState<DataMode>("live");
  const [analyses, setAnalyses] = useState<Analysis[]>([]);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [running, setRunning] = useState(false);
  const [selected, select] = useState<MonitoringEvent | null>(null);
  const [approved, setApproved] = useState(new Set<string>());
  const [weatherOverride, setWeatherStatus] = useState<string | null>(null);
  const known = useRef<Set<string> | null>(null);
  const languageRef = useRef(language);
  languageRef.current = language;

  const events = useMemo(
    () => [
      ...localEvents,
      ...liveEvents,
      ...(intel?.events ?? []),
      ...(dataMode === "demo" ? sampleEvents : []),
    ],
    [localEvents, liveEvents, intel, dataMode],
  );

  const addAudit = useCallback((entry: Omit<AuditEntry, "id" | "time">) => {
    setAudit((prev) =>
      [
        {
          ...entry,
          id: `audit-ui-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          time: new Date().toISOString(),
        },
        ...prev,
      ].slice(0, 600),
    );
  }, []);

  const refreshLive = useCallback(async () => {
    setLiveLoading(true);
    try {
      const data = await getLiveData();
      setLiveEvents(data.events);
      setSources(data.sources);
      setForecasts(data.forecasts);
      setLiveUpdatedAt(data.generatedAt);
      for (const s of data.sources)
        if (s.status === "Error" || s.status === "Delayed")
          addAudit({
            agent: "Ingestion",
            eventId: s.id,
            action: `${s.name}: ${s.status}. ${s.message}`,
            status: "error",
          });
      // Alert on new high-severity real events (not on the first load).
      const fresh = data.events.filter(
        (e) => isAlertWorthy(e) && known.current && !known.current.has(e.id),
      );
      known.current = new Set(data.events.map((e) => e.id));
      for (const e of fresh.slice(0, 3)) {
        const ar = languageRef.current === "ar";
        toast.warning(ar ? e.titleAr : e.title, { description: ar ? e.locationAr : e.location });
        addAudit({
          agent: "Alerts",
          eventId: e.id,
          action: `New high-severity ${eventKind(e)}: ${e.title} (${e.location})`,
          status: "success",
        });
      }
      if (
        fresh.length &&
        typeof Notification !== "undefined" &&
        Notification.permission === "granted"
      )
        new Notification("LNIMC", { body: `${fresh.length} new high-severity alert(s)` });
    } catch (error) {
      console.error("[live] refresh failed", error);
      setSources((prev) =>
        prev.map((s) => ({ ...s, status: s.status === "Connected" ? "Delayed" : s.status })),
      );
      addAudit({
        agent: "Ingestion",
        eventId: "live",
        action: "Could not reach the LNIMC server for live data.",
        status: "error",
      });
    } finally {
      setLiveLoading(false);
    }
  }, [addAudit]);

  const refreshIntel = useCallback(
    async (force = false) => {
      setIntelLoading(true);
      try {
        const data = await getIntelligence({ data: { force } });
        setIntel(data);
        for (const s of data.sources)
          if (s.status === "Error" || s.status === "Delayed")
            addAudit({
              agent: "Intelligence",
              eventId: s.id,
              action: `${s.name}: ${s.status}. ${s.message}`,
              status: "error",
            });
      } catch (error) {
        console.error("[intel] refresh failed", error);
        addAudit({
          agent: "Intelligence",
          eventId: "osint",
          action: "Could not run the open-source intelligence cycle.",
          status: "error",
        });
      } finally {
        setIntelLoading(false);
      }
    },
    [addAudit],
  );

  useEffect(() => {
    void refreshIntel();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void refreshIntel();
    }, INTEL_REFRESH_MS);
    return () => clearInterval(timer);
  }, [refreshIntel]);

  useEffect(() => {
    const saved = localStorage.getItem("lnimc-data-mode");
    if (saved === "demo") setDataModeState("demo");
    void refreshLive();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void refreshLive();
    }, LIVE_REFRESH_MS);
    return () => clearInterval(timer);
  }, [refreshLive]);

  function setDataMode(m: DataMode) {
    setDataModeState(m);
    localStorage.setItem("lnimc-data-mode", m);
  }

  async function run() {
    setRunning(true);
    try {
      const result = await orchestrate(events);
      setAnalyses(result.analyses);
      setAudit((prev) => [...result.audit, ...prev].slice(0, 600));
    } finally {
      setRunning(false);
    }
  }
  // Re-analyse only when the set of events changes, not on every poll.
  const eventKey = events.map((e) => e.id).join("|");
  useEffect(() => {
    void run();
  }, [eventKey]);

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
  }, [language]);

  function approve(id: string) {
    setApproved((prev) => new Set([...prev, id]));
    addAudit({
      agent: "Human reviewer",
      eventId: id,
      action: "Recommendation approved for review only. No action executed.",
      status: "success",
    });
  }

  const meteo = sources.find((s) => s.id === "open-meteo");
  const weatherStatus =
    weatherOverride ??
    (liveLoading && !meteo
      ? "loading"
      : meteo?.status === "Connected" || meteo?.status === "Delayed"
        ? "live"
        : "unavailable");

  return (
    <Context.Provider
      value={{
        language,
        setLanguage,
        t: (en, ar) => (language === "en" ? en : ar),
        events,
        setEvents,
        analyses,
        audit,
        run,
        running,
        selected,
        select,
        approved,
        approve,
        addAudit,
        weatherStatus,
        setWeatherStatus: (s) => setWeatherStatus(s === "loading" ? "loading" : null),
        dataMode,
        setDataMode,
        sources: intel ? [...sources, ...intel.sources] : sources,
        forecasts,
        liveUpdatedAt,
        liveLoading,
        refreshLive,
        intel,
        intelLoading,
        refreshIntel,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useMonitoring() {
  const store = useContext(Context);
  if (!store) throw new Error("Monitoring provider missing");
  return store;
}
