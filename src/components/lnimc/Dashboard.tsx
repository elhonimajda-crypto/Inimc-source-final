import { lazy, Suspense, useState } from "react";
import { ClientOnly, Link } from "@tanstack/react-router";
import {
  Activity,
  ArrowUpRight,
  CalendarDays,
  ChevronRight,
  CloudSun,
  Flame,
  MapPin,
  Network,
  Newspaper,
  Radio,
  Shield,
  ShieldCheck,
  TriangleAlert,
  Waves,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMonitoring } from "./store";
import {
  categoryArabic,
  regionArabic,
  severityArabic,
  type MonitoringEvent,
} from "@/lib/monitoring";
import { downloadReport } from "@/lib/imports";
import { filterEvents, noFilters, type EventFilters } from "@/lib/filters";
import { libyanPlaces } from "@/lib/assistant/places";
import { eventKind, kindLabel } from "@/lib/monitoring";
const LibyaMap = lazy(() => import("./LibyaMap"));
export const agentNames = [
  ["Cybersecurity Agent", "وكيل الأمن السيبراني", ShieldCheck],
  ["Climate Agent", "وكيل المناخ", CloudSun],
  ["Geospatial Agent", "الوكيل الجغرافي", MapPin],
  ["Intelligence Agent", "وكيل الاستخبارات", Network],
  ["Risk Assessment Agent", "وكيل تقييم المخاطر", Activity],
  ["Response Agent", "وكيل الاستجابة", Radio],
] as const;
export function PageHeading({
  en,
  ar,
  subtitle,
  subtitleAr,
  children,
}: {
  en: string;
  ar: string;
  subtitle: string;
  subtitleAr: string;
  children?: React.ReactNode;
}) {
  const { t } = useMonitoring();
  return (
    <div className="page-heading">
      <div>
        <h1>{t(en, ar)}</h1>
        <p>{t(subtitle, subtitleAr)}</p>
      </div>
      <div className="flex items-center gap-2 flex-wrap">{children}</div>
    </div>
  );
}
export function Severity({ event }: { event: MonitoringEvent }) {
  const { language } = useMonitoring();
  return (
    <span className={`severity ${event.severity}`}>
      {language === "en" ? event.severity : severityArabic[event.severity]}
    </span>
  );
}
export function EventIcon({ event }: { event: MonitoringEvent }) {
  const Icon =
    event.category === "Intelligence"
      ? Newspaper
      : event.category === "Cybersecurity"
        ? Shield
        : event.category === "Weather"
          ? CloudSun
          : event.category === "Wildfire"
            ? Flame
            : Waves;
  return (
    <Icon
      size={15}
      className={
        event.category === "Intelligence"
          ? "text-cyan"
          : event.category === "Cybersecurity"
            ? "text-primary"
            : event.category === "Weather"
              ? "text-cyan"
              : event.category === "Wildfire"
                ? "text-warning"
                : "text-destructive"
      }
    />
  );
}
export function MapPanel({ large = false }: { large?: boolean }) {
  const { t, events, liveUpdatedAt, dataMode } = useMonitoring();
  const [filters, setFilters] = useState<EventFilters>(noFilters);
  const set = (k: keyof EventFilters) => (v: string) => setFilters((f) => ({ ...f, [k]: v }));
  const shown = filterEvents(events, filters);
  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>
            <MapPin size={16} className="text-primary" />
            {t("Live Operational Map", "خريطة العمليات المباشرة")}
          </h2>
          <p className="panel-subtitle">
            {t(
              "OpenStreetMap · real sources, validated inside Libya",
              "OpenStreetMap · مصادر حقيقية، تم التحقق من وقوعها داخل ليبيا",
            )}
          </p>
        </div>
        <select
          aria-label={t("Filter map by region", "تصفية الخريطة حسب المنطقة")}
          className="field text-[10px] py-1.5 px-2 max-w-36"
          value={filters.region}
          onChange={(e) => set("region")(e.target.value)}
        >
          <option value="All">{t("All regions", "جميع المناطق")}</option>
          {(["Western", "Eastern", "Southern"] as const).map((r) => (
            <option key={r} value={r}>
              {t(`${r} Libya`, regionArabic[r])}
            </option>
          ))}
        </select>
      </div>
      {large && (
        <div className="px-4 py-3 border-b border-border flex gap-2 flex-wrap items-center">
          {["All", "Wildfire", "Disaster", "Weather", "Cybersecurity", "Intelligence"].map((c) => (
            <Button
              key={c}
              size="sm"
              variant={filters.category === c ? "secondary" : "ghost"}
              onClick={() => set("category")(c)}
            >
              {c === "All"
                ? t("All events", "جميع الأحداث")
                : t(c, categoryArabic[c as keyof typeof categoryArabic])}
            </Button>
          ))}
          <select
            aria-label={t("City", "المدينة")}
            className="field text-[11px] py-1.5 px-2"
            value={filters.city}
            onChange={(e) => set("city")(e.target.value)}
          >
            <option value="All">{t("All cities", "كل المدن")}</option>
            {libyanPlaces.map((p) => (
              <option key={p.name} value={p.name}>
                {t(p.name, p.ar)}
              </option>
            ))}
          </select>
          <select
            aria-label={t("Severity", "الخطورة")}
            className="field text-[11px] py-1.5 px-2"
            value={filters.severity}
            onChange={(e) => set("severity")(e.target.value)}
          >
            <option value="All">{t("All severities", "كل المستويات")}</option>
            {(["High", "Medium", "Low"] as const).map((v) => (
              <option key={v} value={v}>
                {t(v, severityArabic[v])}
              </option>
            ))}
          </select>
          <label className="text-[11px] text-muted-foreground flex items-center gap-1">
            {t("From", "من")}
            <input
              type="date"
              className="field text-[11px] py-1 px-2"
              value={filters.from}
              onChange={(e) => set("from")(e.target.value)}
            />
          </label>
          <label className="text-[11px] text-muted-foreground flex items-center gap-1">
            {t("To", "إلى")}
            <input
              type="date"
              className="field text-[11px] py-1 px-2"
              value={filters.to}
              onChange={(e) => set("to")(e.target.value)}
            />
          </label>
          {JSON.stringify(filters) !== JSON.stringify(noFilters) && (
            <Button size="sm" variant="ghost" onClick={() => setFilters(noFilters)}>
              {t("Clear", "مسح")}
            </Button>
          )}
        </div>
      )}
      <div className={`map-host ${large ? "large" : ""}`}>
        <ClientOnly
          fallback={
            <div className="grid place-items-center h-full text-muted-foreground text-xs">
              {t("Loading map…", "تحميل الخريطة…")}
            </div>
          }
        >
          <Suspense
            fallback={
              <div className="grid place-items-center h-full text-muted-foreground text-xs">
                {t("Loading map…", "تحميل الخريطة…")}
              </div>
            }
          >
            <LibyaMap filters={filters} interactive={large} />
          </Suspense>
        </ClientOnly>
        <div className="map-badge">
          <span className="status-dot" />
          {shown.length} {t("EVENTS ON MAP", "حدثاً على الخريطة")}
        </div>
      </div>
      <div className="map-legend">
        <div className="flex gap-4 flex-wrap">
          {[
            { en: "Observed", ar: "مرصود فعلياً", style: { background: "#dc2626" } },
            {
              en: "Official warning",
              ar: "تحذير رسمي",
              style: { background: "#f97316", outline: "2px solid #fff" },
            },
            {
              en: "Forecast (probabilistic)",
              ar: "توقع احتمالي",
              style: { background: "transparent", border: "2px dashed #f97316" },
            },
            { en: "My location", ar: "موقعي", style: { background: "#3b82f6" } },
          ].map((c) => (
            <span className="flex items-center gap-1.5" key={c.en}>
              <span className="legend-dot" style={c.style} />
              {t(c.en, c.ar)}
            </span>
          ))}
        </div>
        <span className={dataMode === "demo" ? "text-warning" : "text-muted-foreground"}>
          {dataMode === "demo"
            ? t("Demo mode: sample events shown", "وضع تجريبي: تظهر أحداث تجريبية")
            : liveUpdatedAt
              ? `${t("Updated", "آخر تحديث")} ${liveUpdatedAt.slice(11, 16)} UTC`
              : t("Connecting to sources…", "جارٍ الاتصال بالمصادر…")}
        </span>
      </div>
    </section>
  );
}
export function RegionRisk() {
  const { t, language, analyses, events, dataMode } = useMonitoring();
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>
          <Activity size={15} className="text-cyan" />
          {t("Regional Risk Index", "مؤشر المخاطر الإقليمي")}
        </h2>
        {dataMode === "demo" && <span className="demo-tag">{t("DEMO", "تجريبي")}</span>}
      </div>
      {(["Western", "Eastern", "Southern"] as const).map((r) => {
        const scores = analyses.filter((a) => a.event.region === r);
        const score = scores.length
          ? Math.round(scores.reduce((s, a) => s + a.score, 0) / scores.length)
          : 0;
        return (
          <div className="region-row" key={r}>
            <div className="flex justify-between text-[11px]">
              <span>{language === "en" ? `${r} Libya` : regionArabic[r]}</span>
              <span className={score >= 60 ? "text-warning" : "text-cyan"}>
                {score}
                <span className="text-muted-foreground"> / 100</span>
              </span>
            </div>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${score}%` }} />
            </div>
            <div className="text-[9px] text-muted-foreground mt-1.5">
              {events.filter((e) => e.region === r).length} {t("monitored events", "أحداث مرصودة")}
            </div>
          </div>
        );
      })}
    </section>
  );
}
export function ActivityChart() {
  const { t, events } = useMonitoring();
  // Events per UTC day over the last 7 days, by observation time.
  const days = Array.from({ length: 7 }, (_, i) =>
    new Date(Date.now() - (6 - i) * 86_400_000).toISOString().slice(0, 10),
  );
  const counts = days.map((d) => events.filter((e) => e.timestamp.slice(0, 10) === d).length);
  const max = Math.max(1, ...counts);
  const pts = counts.map((n, i) => `${i * 50},${105 - (n / max) * 95}`).join(" ");
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>
          <Activity size={15} className="text-primary" />
          {t("Event Activity", "نشاط الأحداث")}
        </h2>
        <span className="text-[10px] text-muted-foreground">
          {t("LAST 7 DAYS · UTC", "آخر 7 أيام · UTC")}
        </span>
      </div>
      <div className="chart-wrap">
        <svg
          viewBox="0 0 300 110"
          preserveAspectRatio="none"
          role="img"
          aria-label={t(
            `Events per day: ${counts.join(", ")}`,
            `الأحداث في اليوم: ${counts.join("، ")}`,
          )}
        >
          <path className="chart-grid" d="M0 25H300 M0 50H300 M0 75H300 M0 100H300" />
          <polygon className="chart-area" points={`0,110 ${pts} 300,110`} />
          <polyline className="chart-line" points={pts} />
        </svg>
      </div>
      <div className="flex justify-between px-5 pb-3 text-[9px] text-muted-foreground font-mono">
        {days.map((d, i) => (
          <span key={d}>
            {d.slice(5)}
            <br />
            {counts[i]}
          </span>
        ))}
      </div>
      <div className="flex gap-4 px-5 pb-4 text-[10px]">
        <span className="text-cyan">
          ● {t("Events by observation date", "الأحداث حسب تاريخ الرصد")}
        </span>
        <span className="text-muted-foreground">
          {t(`Peak ${max} per day`, `الذروة ${max} في اليوم`)}
        </span>
      </div>
    </section>
  );
}
export function Dashboard() {
  const { t, language, events, analyses, audit, select, sources, dataMode, liveUpdatedAt } =
    useMonitoring();
  const high = events.filter((e) => e.severity === "High").length;
  const connectedSources = sources.filter((s) => s.status === "Connected").length;
  const rank = { High: 0, Medium: 1, Low: 2 };
  const priority = [...events]
    .sort((a, b) => rank[a.severity] - rank[b.severity] || b.timestamp.localeCompare(a.timestamp))
    .slice(0, 4);
  return (
    <>
      <PageHeading
        en="National Overview"
        ar="نظرة وطنية عامة"
        subtitle="Situational awareness across Eastern, Western, and Southern Libya."
        subtitleAr="وعي ميداني شامل في شرق ليبيا وغربها وجنوبها."
      >
        <div className="flex items-center gap-2 text-[10px] text-muted-foreground border border-border rounded px-3 py-2">
          <CalendarDays size={13} />
          {new Date().toLocaleDateString(language === "ar" ? "ar-LY" : "en-GB", {
            day: "numeric",
            month: "long",
            year: "numeric",
          })}
          {" · "}
          {dataMode === "demo" ? t("Demo mode", "وضع تجريبي") : t("Live", "مباشر")}
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={() =>
            downloadReport("LNIMC-situation-report.json", {
              mode: dataMode === "demo" ? "demonstration (includes sample events)" : "live sources",
              sources,
              liveUpdatedAt,
              generatedAt: new Date().toISOString(),
              events,
              analyses,
              audit,
            })
          }
        >
          <ArrowUpRight />
          {t("Export report", "تصدير التقرير")}
        </Button>
      </PageHeading>
      <div className="stats-grid">
        {[
          {
            label: t("Monitored Events", "الأحداث المرصودة"),
            value: events.length,
            icon: Radio,
            color: "text-primary",
            note: t("Real sources + field reports", "مصادر حقيقية + بلاغات ميدانية"),
            bottom: "text-muted-foreground",
          },
          {
            label: t("High-Severity Events", "أحداث عالية الخطورة"),
            value: high,
            icon: TriangleAlert,
            color: "text-destructive",
            note: t("Human review required before action", "تتطلب مراجعة بشرية قبل أي إجراء"),
            bottom: "text-destructive",
          },
          {
            label: t("Analysis Agents", "وكلاء التحليل"),
            value: "06",
            icon: Network,
            color: "text-cyan",
            note: t("All six agents operational", "جميع الوكلاء الستة يعملون"),
            bottom: "text-success",
          },
          {
            label: t("Live Data Sources", "مصادر البيانات المباشرة"),
            value: `${String(connectedSources).padStart(2, "0")}/${String(sources.length || 3).padStart(2, "0")}`,
            icon: ShieldCheck,
            color: "text-success",
            note: t("Verified connections only", "اتصالات تم التحقق منها فقط"),
            bottom: "text-muted-foreground",
          },
        ].map((s) => (
          <article key={s.label} className="stat">
            <div className="stat-top">
              <span>{s.label}</span>
              <div className={`stat-icon ${s.color}`}>
                <s.icon size={17} />
              </div>
            </div>
            <div className="stat-number">
              {typeof s.value === "number" ? String(s.value).padStart(2, "0") : s.value}
            </div>
            <div className={`stat-bottom ${s.bottom}`}>
              {s.icon === Network && <span className="status-dot" />}
              {s.note}
            </div>
          </article>
        ))}
      </div>
      <div className="dashboard-grid">
        <MapPanel />
        <section className="panel flex flex-col">
          <div className="panel-head">
            <div>
              <h2>
                <TriangleAlert size={15} className="text-warning" />
                {t("Priority Events", "الأحداث ذات الأولوية")}
              </h2>
              <p className="panel-subtitle">{t("Highest severity first", "الأعلى خطورة أولاً")}</p>
            </div>
            {dataMode === "demo" && <span className="demo-tag">{t("DEMO", "تجريبي")}</span>}
          </div>
          {priority.length === 0 && (
            <p className="p-4 text-xs text-muted-foreground">
              {t(
                "No events from connected sources right now.",
                "لا توجد أحداث من المصادر المتصلة حالياً.",
              )}
            </p>
          )}
          {priority.map((e) => (
            <div
              role="button"
              tabIndex={0}
              onClick={() => select(e)}
              onKeyDown={(key) => {
                if (key.key === "Enter") select(e);
              }}
              className="feed-item"
              key={e.id}
            >
              <div className="feed-icon">
                <EventIcon event={e} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="feed-title">{t(e.title, e.titleAr)}</div>
                <div className="feed-meta">
                  <MapPin size={10} />
                  {t(e.location, e.locationAr)}
                  <span className="ms-auto font-mono">
                    {e.timestamp.slice(5, 10)} {e.timestamp.slice(11, 16)}
                  </span>
                </div>
                <div className="mt-2 flex justify-between items-center">
                  <Severity event={e} />
                  <span className="text-[9px] text-muted-foreground">
                    {t(...kindLabel[eventKind(e)])}
                  </span>
                </div>
              </div>
            </div>
          ))}
          <div className="mt-auto p-3">
            <Button asChild variant="ghost" size="sm" className="w-full text-primary">
              <Link to="/incidents">
                {t("View all events", "عرض جميع الأحداث")}
                <ChevronRight size={13} />
              </Link>
            </Button>
          </div>
        </section>
      </div>
      <div className="lower-grid">
        <ActivityChart />
        <RegionRisk />
        <section className="panel">
          <div className="panel-head">
            <h2>
              <Network size={15} className="text-primary" />
              {t("Agent Status", "حالة الوكلاء")}
            </h2>
            <span className="text-success text-[10px]">6 / 6</span>
          </div>
          {agentNames.map(([en, ar, Icon]) => (
            <div className="agent-mini" key={en}>
              <Icon size={13} />
              <span>{t(en, ar)}</span>
              <span className="status-dot" />
            </div>
          ))}
          <div className="px-4 py-3 text-[9px] text-muted-foreground border-t border-border">
            {t("Deterministic analysis · Human supervised", "تحليل حتمي · بإشراف بشري")}
          </div>
        </section>
      </div>
    </>
  );
}
