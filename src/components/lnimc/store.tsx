import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import {
  sampleEvents,
  type MonitoringEvent,
  type Language,
  type Analysis,
  type AuditEntry,
} from "@/lib/monitoring";
import { orchestrate } from "@/lib/agents/orchestrator";
interface Store {
  language: Language;
  setLanguage: (l: Language) => void;
  t: (en: string, ar: string) => string;
  events: MonitoringEvent[];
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
  weatherStatus: string;
  setWeatherStatus: (s: string) => void;
}
const Context = createContext<Store | null>(null);
export function MonitoringProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>("en");
  const [events, setEvents] = useState(sampleEvents);
  const [analyses, setAnalyses] = useState<Analysis[]>([]);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [running, setRunning] = useState(false);
  const [selected, select] = useState<MonitoringEvent | null>(null);
  const [approved, setApproved] = useState(new Set<string>());
  const [weatherStatus, setWeatherStatus] = useState("unavailable");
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
  useEffect(() => {
    void run();
  }, [events]);
  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
  }, [language]);
  function approve(id: string) {
    setApproved((prev) => new Set([...prev, id]));
    setAudit((prev) => [
      {
        id: `approval-${Date.now()}`,
        time: new Date().toISOString(),
        agent: "Human reviewer",
        eventId: id,
        action: "Recommendation approved for review only. No action executed.",
        status: "success",
      },
      ...prev,
    ]);
  }
  function addAudit(entry: Omit<AuditEntry, "id" | "time">) {
    setAudit((prev) =>
      [{ ...entry, id: `audit-ui-${Date.now()}`, time: new Date().toISOString() }, ...prev].slice(
        0,
        600,
      ),
    );
  }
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
        setWeatherStatus,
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
