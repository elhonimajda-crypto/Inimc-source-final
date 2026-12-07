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
    event.category === "Cybersecurity"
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
        event.category === "Cybersecurity"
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
  const { t, events } = useMonitoring();
  const [region, setRegion] = useState("All");
  const [category, setCategory] = useState("All");
  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2>
            <MapPin size={16} className="text-primary" />
            {t("Libya Operational Map", "خريطة العمليات الليبية")}
          </h2>
          <p className="panel-subtitle">
            {t(
              "Geographically validated events · Libya only",
              "أحداث تم التحقق من مواقعها · ليبيا فقط",
            )}
          </p>
        </div>
        <select
          aria-label={t("Filter map by region", "تصفية الخريطة حسب المنطقة")}
          className="field text-[10px] py-1.5 px-2 max-w-36"
          value={region}
          onChange={(e) => setRegion(e.target.value)}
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
        <div className="px-4 py-3 border-b border-border flex gap-2 flex-wrap">
          {["All", "Cybersecurity", "Weather", "Wildfire", "Disaster"].map((c) => (
            <Button
              key={c}
              size="sm"
              variant={category === c ? "secondary" : "ghost"}
              onClick={() => setCategory(c)}
            >
              {c === "All"
                ? t("All events", "جميع الأحداث")
                : t(c, categoryArabic[c as keyof typeof categoryArabic])}
            </Button>
          ))}
        </div>
      )}
      <div className={`map-host ${large ? "large" : ""}`}>
        <ClientOnly
          fallback={
            <div className="grid place-items-center h-full text-muted-foreground text-xs">
              {t("Loading Libya map…", "تحميل خريطة ليبيا…")}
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
            <LibyaMap region={region} category={category} />
          </Suspense>
        </ClientOnly>
        <div className="map-badge">
          <span className="status-dot" />
          {
            events.filter(
              (e) =>
                (region === "All" || e.region === region) &&
                (category === "All" || e.category === category),
            ).length
          }{" "}
          {t("VALIDATED LOCATIONS", "مواقع تم التحقق منها")}
        </div>
      </div>
      <div className="map-legend">
        <div className="flex gap-4 flex-wrap">
          {[
            { name: "Cybersecurity", ar: "الأمن السيبراني", color: "bg-primary" },
            { name: "Weather", ar: "الطقس", color: "bg-cyan" },
            { name: "Wildfire", ar: "الحرائق", color: "bg-warning" },
            { name: "Disaster", ar: "الكوارث", color: "bg-destructive" },
          ].map((c) => (
            <span className="flex items-center gap-1.5" key={c.name}>
              <span className={`legend-dot ${c.color}`} />
              {t(c.name, c.ar)}
            </span>
          ))}
        </div>
        <span className="text-warning">
          {t("Sample events labeled in detail", "أحداث تجريبية موضحة بالتفصيل")}
        </span>
      </div>
    </section>
  );
}
export function RegionRisk() {
  const { t, language, analyses, events } = useMonitoring();
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>
          <Activity size={15} className="text-cyan" />
          {t("Regional Risk Index", "مؤشر المخاطر الإقليمي")}
        </h2>
        <span className="demo-tag">{t("DEMO", "تجريبي")}</span>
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
              {events.filter((e) => e.region === r).length}{" "}
              {t("monitored sample events", "أحداث تجريبية مرصودة")}
            </div>
          </div>
        );
      })}
    </section>
  );
}
export function ActivityChart() {
  const { t, events } = useMonitoring();
  const counts = Array.from(
    { length: 7 },
    (_, i) =>
      events.filter((e) => {
        const hour = new Date(e.timestamp).getUTCHours();
        const minute = new Date(e.timestamp).getUTCMinutes();
        return Math.floor((hour * 60 + minute - 780) / 15) === i;
      }).length,
  );
  const pts = counts.map((n, i) => `${i * 50},${100 - n * 25}`).join(" ");
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>
          <Activity size={15} className="text-primary" />
          {t("Event Activity", "نشاط الأحداث")}
        </h2>
        <span className="text-[10px] text-muted-foreground">
          {t("29 NOV · SAMPLE", "29 نوفمبر · تجريبي")}
        </span>
      </div>
      <div className="chart-wrap">
        <svg
          viewBox="0 0 300 110"
          preserveAspectRatio="none"
          role="img"
          aria-label={t(
            "Sample event counts by 15-minute interval",
            "عدد الأحداث التجريبية كل 15 دقيقة",
          )}
        >
          <path className="chart-grid" d="M0 25H300 M0 50H300 M0 75H300 M0 100H300" />
          <polygon className="chart-area" points={`0,110 ${pts} 300,110`} />
          <polyline className="chart-line" points={pts} />
        </svg>
      </div>
      <div className="flex justify-between px-5 pb-3 text-[9px] text-muted-foreground font-mono">
        <span>13:00</span>
        <span>13:30</span>
        <span>14:00</span>
        <span>14:30 UTC</span>
      </div>
      <div className="flex gap-4 px-5 pb-4 text-[10px]">
        <span className="text-cyan">● {t("Sample events", "أحداث تجريبية")}</span>
        <span className="text-muted-foreground">{t("15-minute intervals", "فواصل 15 دقيقة")}</span>
      </div>
    </section>
  );
}
export function Dashboard() {
  const { t, events, analyses, audit, select, weatherStatus } = useMonitoring();
  const high = events.filter((e) => e.severity === "High").length;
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
          {t("29 November 2026 · Sample", "29 نوفمبر 2026 · تجريبي")}
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={() =>
            downloadReport("LNIMC-situation-report.json", {
              mode: "demonstration",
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
            note: t("Across 3 operational regions", "عبر 3 مناطق عمليات"),
            bottom: "text-muted-foreground",
          },
          {
            label: t("High-Severity Events", "أحداث عالية الخطورة"),
            value: high,
            icon: TriangleAlert,
            color: "text-destructive",
            note: t("Unverified · human review required", "غير مؤكدة · تتطلب مراجعة بشرية"),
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
            value: weatherStatus === "live" ? "01" : "00",
            icon: ShieldCheck,
            color: "text-success",
            note: t("Security sensors not connected", "حساسات الأمن غير متصلة"),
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
              <p className="panel-subtitle">
                {t(
                  "Sample scenarios · not verified incidents",
                  "سيناريوهات تجريبية · ليست حوادث مؤكدة",
                )}
              </p>
            </div>
            <span className="demo-tag">{t("DEMO", "تجريبي")}</span>
          </div>
          {events.slice(0, 4).map((e) => (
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
                  <span className="ms-auto font-mono">{e.timestamp.slice(11, 16)}</span>
                </div>
                <div className="mt-2 flex justify-between items-center">
                  <Severity event={e} />
                  <span className="text-[9px] text-muted-foreground">
                    {t("Simulated", "محاكاة")}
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
