import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  Activity,
  ArrowUpRight,
  Check,
  CloudSun,
  Download,
  FileJson,
  Globe,
  LoaderCircle,
  LockKeyhole,
  Network,
  Play,
  RefreshCw,
  ShieldCheck,
  Upload,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMonitoring } from "./store";
import {
  PageHeading,
  MapPanel,
  Severity,
  EventIcon,
  RegionRisk,
  ActivityChart,
  agentNames,
} from "./Dashboard";
import {
  categoryArabic,
  eventKind,
  kindLabel,
  regionArabic,
  sourceArabic,
  type MonitoringEvent,
} from "@/lib/monitoring";
import { levelArabic } from "@/lib/sources/forecast";
import { summarizeCyberRisk } from "@/lib/cyber/risk";
import type { SourceState } from "@/lib/sources/live.functions";
import { parseSecurityImport, downloadReport } from "@/lib/imports";
export function EventsTable({ events }: { events: MonitoringEvent[] }) {
  const { t, language, select, analyses, approved } = useMonitoring();
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead>
          <tr>
            <th>{t("Event / category", "الحدث / الفئة")}</th>
            <th>{t("Location", "الموقع")}</th>
            <th>{t("Severity", "الخطورة")}</th>
            <th>{t("Data source", "مصدر البيانات")}</th>
            <th>{t("Risk", "المخاطر")}</th>
            <th>{t("Review", "المراجعة")}</th>
          </tr>
        </thead>
        <tbody>
          {events.map((e) => (
            <tr key={e.id}>
              <td>
                <Button
                  variant="link"
                  className="h-auto p-0 text-foreground text-start whitespace-normal justify-start text-xs"
                  onClick={() => select(e)}
                >
                  <EventIcon event={e} />
                  {t(e.title, e.titleAr)}
                </Button>
                <div className="text-[10px] text-muted-foreground mt-1">
                  {e.id} · {language === "en" ? e.category : categoryArabic[e.category]}
                </div>
              </td>
              <td className="whitespace-nowrap">
                {t(e.location, e.locationAr)}
                <div className="text-[10px] text-muted-foreground mt-1">
                  {language === "en" ? e.region : regionArabic[e.region]}
                </div>
              </td>
              <td>
                <Severity event={e} />
              </td>
              <td className="text-[10px] whitespace-nowrap">
                <span
                  className={
                    e.source === "Simulated Data"
                      ? "text-warning"
                      : e.source === "Live API Data"
                        ? "text-success"
                        : "text-cyan"
                  }
                >
                  {e.provider ?? (language === "en" ? e.source : sourceArabic[e.source])}
                </span>
                <div className="text-[9px] mt-1">{t(...kindLabel[eventKind(e)])}</div>
                <div className="text-[9px] text-muted-foreground mt-1">
                  {e.timestamp.slice(0, 10)} {e.timestamp.slice(11, 16)} UTC
                </div>
              </td>
              <td className="font-mono">
                {analyses.find((a) => a.event.id === e.id)?.score ?? "—"}
                <span className="text-muted-foreground text-[9px]">/100</span>
              </td>
              <td>
                <Button variant="ghost" size="sm" onClick={() => select(e)}>
                  {approved.has(e.id) ? <Check className="text-success" /> : <ArrowUpRight />}
                  {approved.has(e.id) ? t("Approved", "موافق عليه") : t("Review", "مراجعة")}
                </Button>
              </td>
            </tr>
          ))}
          {events.length === 0 && (
            <tr>
              <td colSpan={6} className="text-center text-muted-foreground">
                {t("No events match these filters.", "لا توجد أحداث تطابق هذه المرشحات.")}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
export function CyberRiskPanel() {
  const { t, events, approved, analyses } = useMonitoring();
  const r = summarizeCyberRisk(events, approved);
  const tone = r.score >= 70 ? "text-destructive" : r.score >= 40 ? "text-warning" : "text-success";
  return (
    <section className="panel mb-5">
      <div className="panel-head">
        <h2>
          <ShieldCheck size={16} className="text-primary" />
          {t("Cyber Risk Dashboard", "لوحة المخاطر السيبرانية")}
        </h2>
        <span className="text-[10px] text-muted-foreground">
          {t("Method: docs/methodology.md", "المنهجية: docs/methodology.md")}
        </span>
      </div>
      <div className="stats-grid p-4">
        {[
          [t("Risk score", "درجة المخاطر"), `${r.score}/100`, tone],
          [t("Threats detected", "التهديدات المكتشفة"), r.threats, ""],
          [t("Open incidents", "الحوادث المفتوحة"), r.open, ""],
          [t("Connected devices", "الأجهزة المتصلة"), 0, "text-muted-foreground"],
          [t("Risk, last 24 h", "المخاطر آخر 24 ساعة"), `${r.trend24h}/100`, ""],
          [t("Risk, last 7 days", "المخاطر آخر 7 أيام"), `${r.trend7d}/100`, ""],
        ].map(([label, value, cls]) => (
          <article key={String(label)} className="stat">
            <div className="stat-top">
              <span>{label}</span>
            </div>
            <div className={`stat-number ${cls}`}>{value}</div>
          </article>
        ))}
      </div>
      <div className="px-4 pb-4 text-xs">
        {r.contributors.length === 0 ? (
          <p className="text-muted-foreground">
            {t(
              "No security events yet. Connect devices through Wazuh (see docs/wazuh-setup.md) or import authorized logs in Settings. The score stays 0 until real evidence exists.",
              "لا توجد أحداث أمنية بعد. اربط الأجهزة عبر Wazuh (راجع docs/wazuh-setup.md) أو استورد سجلات معتمدة من الإعدادات. تبقى الدرجة 0 حتى توجد أدلة حقيقية.",
            )}
          </p>
        ) : (
          <>
            <h3 className="text-sm mb-2">
              {t("Why the risk is at this level", "لماذا المخاطر بهذا المستوى")}
            </h3>
            <ul className="space-y-1">
              {r.contributors.map((c) => (
                <li key={c.event.id}>
                  <b>{c.risk}</b> · {t(c.event.title, c.event.titleAr)} (
                  {t(c.event.location, c.event.locationAr)}) —{" "}
                  <span className="text-muted-foreground">
                    {t(
                      `severity ${c.inputs.severity}/10, evidence ${c.inputs.evidence}, asset criticality ${c.inputs.assetCriticality}/5`,
                      `الشدة ${c.inputs.severity}/10، الدليل ${c.inputs.evidence}، أهمية الأصل ${c.inputs.assetCriticality}/5`,
                    )}
                  </span>
                  {analyses.find((a) => a.event.id === c.event.id)?.recommendation && (
                    <div className="text-[10px] text-cyan">
                      {t("Recommendation", "التوصية")}:{" "}
                      {analyses.find((a) => a.event.id === c.event.id)?.recommendation}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}
export function IncidentsPage({ cyber = false }: { cyber?: boolean }) {
  const { t, events } = useMonitoring();
  const [search, setSearch] = useState("");
  const [region, setRegion] = useState("All");
  const [severity, setSeverity] = useState("All");
  const filtered = events.filter(
    (e) =>
      (!cyber || e.category === "Cybersecurity") &&
      (region === "All" || e.region === region) &&
      (severity === "All" || e.severity === severity) &&
      `${e.title} ${e.titleAr} ${e.location} ${e.locationAr} ${e.id}`
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  return (
    <>
      <PageHeading
        en={cyber ? "Cybersecurity Monitoring" : "Threats & Incidents"}
        ar={cyber ? "مراقبة الأمن السيبراني" : "التهديدات والحوادث"}
        subtitle={
          cyber
            ? "Authorized security evidence and clearly labeled demonstration scenarios."
            : "Review, verify, and prioritize geographically validated events."
        }
        subtitleAr={
          cyber
            ? "أدلة أمنية معتمدة وسيناريوهات تجريبية واضحة."
            : "مراجعة الأحداث والتحقق منها وترتيب أولوياتها."
        }
      >
        <Button asChild variant="outline" size="sm">
          <Link to="/settings">
            <Upload />
            {t("Import security logs", "استيراد سجلات أمنية")}
          </Link>
        </Button>
      </PageHeading>
      {cyber && <CyberRiskPanel />}
      <div className="notice">
        {t(
          "No nationwide live cybersecurity monitoring is connected. Sample scenarios are not real incidents; imported logs are connected evidence, not independently verified threats.",
          "لا توجد مراقبة سيبرانية وطنية مباشرة متصلة. السيناريوهات التجريبية ليست حوادث حقيقية؛ السجلات المستوردة أدلة متصلة وليست تهديدات مؤكدة مستقلاً.",
        )}
      </div>
      <div className="filterbar">
        <input
          className="field"
          aria-label={t("Search events", "البحث في الأحداث")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t(
            "Search events, locations, or IDs…",
            "ابحث عن الأحداث أو المواقع أو المعرفات…",
          )}
        />
        <select
          className="field"
          aria-label={t("Region filter", "تصفية المنطقة")}
          value={region}
          onChange={(e) => setRegion(e.target.value)}
        >
          <option value="All">{t("All regions", "جميع المناطق")}</option>
          {(["Western", "Eastern", "Southern"] as const).map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
        <select
          className="field"
          aria-label={t("Severity filter", "تصفية الخطورة")}
          value={severity}
          onChange={(e) => setSeverity(e.target.value)}
        >
          <option value="All">{t("All severities", "جميع مستويات الخطورة")}</option>
          <option>High</option>
          <option>Medium</option>
          <option>Low</option>
        </select>
      </div>
      <section className="panel">
        <div className="panel-head">
          <h2>
            <ShieldCheck size={16} className="text-primary" />
            {t("Event register", "سجل الأحداث")}{" "}
            <span className="text-muted-foreground">({filtered.length})</span>
          </h2>
          <span className="text-[10px] text-muted-foreground">
            {t("Human approval required", "تتطلب موافقة بشرية")}
          </span>
        </div>
        <EventsTable events={filtered} />
      </section>
    </>
  );
}
export function MapPage() {
  return (
    <>
      <PageHeading
        en="Interactive Libya Map"
        ar="خريطة ليبيا التفاعلية"
        subtitle="National geographic scope · Eastern, Western, and Southern operational regions."
        subtitleAr="النطاق الجغرافي الوطني · مناطق العمليات الشرقية والغربية والجنوبية."
      />
      <MapPanel large />
    </>
  );
}
const statusArabic: Record<SourceState["status"], string> = {
  Connected: "متصل",
  Disconnected: "غير متصل",
  Delayed: "متأخر",
  Error: "خطأ",
};
export function SourceStatusBadge({ s }: { s: SourceState }) {
  const { t } = useMonitoring();
  return (
    <span className={`source-status ${s.status}`} title={s.message}>
      {t(s.status, statusArabic[s.status])}
    </span>
  );
}
export function ClimatePage() {
  const { t, language, events, forecasts, sources, liveLoading, refreshLive, liveUpdatedAt } =
    useMonitoring();
  const ar = language === "ar";
  const meteo = sources.find((s) => s.id === "open-meteo");
  const ordered = [...forecasts].sort(
    (a, b) =>
      ["critical", "high", "medium", "low"].indexOf(a.level) -
      ["critical", "high", "medium", "low"].indexOf(b.level),
  );
  return (
    <>
      <PageHeading
        en="Climate, Weather & Flood Monitoring"
        ar="مراقبة المناخ والطقس والفيضانات"
        subtitle="Current conditions, 7-day outlook and flood risk for 19 Libyan cities."
        subtitleAr="الأحوال الحالية وتوقعات 7 أيام وخطر الفيضانات لـ 19 مدينة ليبية."
      >
        {meteo && <SourceStatusBadge s={meteo} />}
        <Button size="sm" onClick={() => void refreshLive()} disabled={liveLoading}>
          <RefreshCw className={liveLoading ? "animate-spin" : ""} />
          {liveLoading ? t("Updating…", "جارٍ التحديث…") : t("Refresh now", "حدّث الآن")}
        </Button>
      </PageHeading>
      <div className="notice">
        {t(
          "Three kinds of information are kept apart: observed events (satellite or sensor), official warnings (GDACS), and LNIMC's probabilistic forecast from Open-Meteo and Copernicus GloFAS models. A forecast level is not an official warning.",
          "نفصل بين ثلاثة أنواع: أحداث مرصودة فعلياً (أقمار صناعية أو حساسات)، وتحذيرات رسمية (GDACS)، وتوقع احتمالي تحسبه المنصة من نماذج Open-Meteo وCopernicus GloFAS. مستوى التوقع ليس تحذيراً رسمياً.",
        )}
      </div>
      {meteo && meteo.status !== "Connected" && (
        <div role="alert" className="notice">
          {t(
            `Open-Meteo: ${meteo.status}. ${meteo.message}`,
            `Open-Meteo: ${statusArabic[meteo.status]}. ${meteo.message}`,
          )}
        </div>
      )}
      <section className="panel">
        <div className="panel-head">
          <h2>
            <CloudSun size={16} className="text-cyan" />
            {t("Current conditions and 7-day outlook", "الأحوال الحالية وتوقعات 7 أيام")}
          </h2>
          <span className="text-[10px] text-muted-foreground font-mono">
            {liveUpdatedAt ? `${liveUpdatedAt.slice(0, 16).replace("T", " ")} UTC` : "—"}
          </span>
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>{t("City", "المدينة")}</th>
                <th>{t("Level", "المستوى")}</th>
                <th>°C</th>
                <th>{t("Humidity", "الرطوبة")}</th>
                <th>{t("Wind km/h", "الرياح كم/س")}</th>
                <th>{t("Pressure hPa", "الضغط هكتوباسكال")}</th>
                <th>{t("Rain next 7 days (mm/day)", "المطر 7 أيام (مم/يوم)")}</th>
                <th>{t("Why", "السبب")}</th>
              </tr>
            </thead>
            <tbody>
              {ordered.map((f) => (
                <tr key={f.place.name}>
                  <td className="whitespace-nowrap">{t(f.place.name, f.place.ar)}</td>
                  <td>
                    <span className={`level-chip ${f.level}`}>
                      {ar ? levelArabic[f.level] : f.level}
                    </span>
                  </td>
                  <td className="font-mono">{f.current.temperature}</td>
                  <td className="font-mono">{f.current.humidity}%</td>
                  <td className="font-mono">{f.current.windKmh}</td>
                  <td className="font-mono">{Math.round(f.current.pressureHpa)}</td>
                  <td className="font-mono text-[10px] whitespace-nowrap">
                    {f.daily.map((d) => d.precipitationMm).join(" · ")}
                  </td>
                  <td className="text-[10px]">
                    {f.reasons.length
                      ? f.reasons.map((r) => r[ar ? 1 : 0]).join(ar ? "؛ " : "; ")
                      : t("No threshold reached", "لم يُتجاوز أي حد")}
                  </td>
                </tr>
              ))}
              {forecasts.length === 0 && (
                <tr>
                  <td colSpan={8} className="text-center text-muted-foreground">
                    {liveLoading
                      ? t("Loading forecasts…", "تحميل التوقعات…")
                      : t("Forecast source unavailable.", "مصدر التوقعات غير متاح.")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {forecasts[0] && (
          <p className="px-4 py-3 text-[10px] text-muted-foreground">
            {t(
              `Issued ${forecasts[0].issuedAt.slice(0, 16).replace("T", " ")} UTC · valid until ${forecasts[0].validUntil.slice(0, 10)} · Open-Meteo (ECMWF, DWD, NOAA models) and Copernicus GloFAS river discharge. Thresholds: docs/methodology.md.`,
              `صدر ${forecasts[0].issuedAt.slice(0, 16).replace("T", " ")} UTC · صالح حتى ${forecasts[0].validUntil.slice(0, 10)} · Open-Meteo (نماذج ECMWF وDWD وNOAA) وتصريف الأودية من Copernicus GloFAS. الحدود موثقة في docs/methodology.md.`,
            )}
          </p>
        )}
      </section>
      <section className="panel section-gap">
        <div className="panel-head">
          <h2>{t("Environmental event register", "سجل الأحداث البيئية")}</h2>
        </div>
        <EventsTable events={events.filter((e) => e.category !== "Cybersecurity")} />
      </section>
    </>
  );
}
const agentDescriptions = [
  [
    "Classifies security indicators from authorized logs and sample events.",
    "يصنف المؤشرات الأمنية من السجلات المعتمدة والأحداث التجريبية.",
  ],
  [
    "Assesses weather observations and environmental severity.",
    "يقيّم أرصاد الطقس وشدة الأحداث البيئية.",
  ],
  [
    "Rejects out-of-country coordinates and identifies operational regions.",
    "يرفض الإحداثيات خارج البلاد ويحدد مناطق العمليات.",
  ],
  [
    "Correlates different event categories in a region within one hour.",
    "يربط فئات الأحداث المختلفة داخل المنطقة خلال ساعة واحدة.",
  ],
  [
    "Combines domain severity with bounded regional correlation.",
    "يجمع شدة الحدث مع ارتباط إقليمي محدود.",
  ],
  [
    "Produces recommendations requiring explicit human review.",
    "ينتج توصيات تتطلب مراجعة بشرية صريحة.",
  ],
];
export function AgentsPage() {
  const { t, analyses, audit, running, run } = useMonitoring();
  const [showLog, setShowLog] = useState(true);
  return (
    <>
      <PageHeading
        en="Multi-Agent Control Center"
        ar="مركز التحكم متعدد الوكلاء"
        subtitle="Six independent deterministic agents. One auditable orchestration pipeline."
        subtitleAr="ستة وكلاء حتميين مستقلين. مسار تنسيق واحد قابل للتدقيق."
      >
        <Button size="sm" onClick={() => void run()} disabled={running}>
          {running ? <LoaderCircle /> : <Play />}
          {running ? t("Analyzing…", "جارٍ التحليل…") : t("Run analysis", "تشغيل التحليل")}
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            downloadReport("LNIMC-agent-audit.json", {
              mode: "session demonstration",
              analyses,
              audit,
            })
          }
        >
          <Download />
          {t("Export audit", "تصدير السجل")}
        </Button>
      </PageHeading>
      <div className="notice">
        {t(
          "Parallel: Cybersecurity + Climate + Geospatial + Intelligence → Risk Assessment → Response. No automatic blocking or external action.",
          "بالتوازي: الأمن السيبراني + المناخ + الجغرافيا + الاستخبارات ← تقييم المخاطر ← الاستجابة. لا حظر تلقائياً ولا إجراءات خارجية.",
        )}
      </div>
      <div className="agent-grid">
        {agentNames.map(([en, ar, Icon], i) => (
          <article className="agent-card" key={en}>
            <div className="flex justify-between">
              <Icon size={24} className="text-cyan" />
              <span className="text-success text-[10px] flex items-center gap-1.5">
                <span className="status-dot" />
                {t("Operational", "يعمل")}
              </span>
            </div>
            <h3>{t(en, ar)}</h3>
            <p>{t(agentDescriptions[i]?.[0] ?? "", agentDescriptions[i]?.[1] ?? "")}</p>
            <div className="mt-5 pt-3 border-t border-border flex justify-between text-[10px] text-muted-foreground">
              <span>
                {t("Processed", "تمت معالجة")}: {analyses.length}
              </span>
              <span>TypeScript · {t("Rule-based", "قائم على القواعد")}</span>
            </div>
          </article>
        ))}
      </div>
      <section className="panel section-gap">
        <div className="panel-head">
          <h2>
            <Network size={16} className="text-primary" />
            {t("Orchestrator Activity Log", "سجل نشاط المنسق")}
          </h2>
          <Button variant="ghost" size="sm" onClick={() => setShowLog(!showLog)}>
            {showLog ? t("Collapse", "طي") : t("Expand", "توسيع")}
          </Button>
        </div>
        {showLog && (
          <div className="table-scroll max-h-96">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{t("Time (UTC)", "الوقت (UTC)")}</th>
                  <th>{t("Agent", "الوكيل")}</th>
                  <th>{t("Event", "الحدث")}</th>
                  <th>{t("Decision / structured output", "القرار / المخرجات المنظمة")}</th>
                </tr>
              </thead>
              <tbody>
                {audit.slice(0, 80).map((a) => (
                  <tr key={`${a.id}-${a.time}`}>
                    <td className="font-mono whitespace-nowrap">{a.time.slice(11, 19)}</td>
                    <td className="whitespace-nowrap">{a.agent}</td>
                    <td className="font-mono whitespace-nowrap text-cyan">{a.eventId}</td>
                    <td>
                      <details>
                        <summary
                          className={`cursor-pointer ${a.status === "error" ? "text-destructive" : "text-muted-foreground"}`}
                        >
                          {t("Inspect decision", "فحص القرار")} · {a.status}
                        </summary>
                        <pre dir="ltr" className="whitespace-pre-wrap mt-2 text-[10px]">
                          {JSON.stringify(a, null, 2)}
                        </pre>
                      </details>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
export function RiskPage() {
  const { t, analyses, events } = useMonitoring();
  const mean = analyses.length
    ? Math.round(analyses.reduce((s, a) => s + a.score, 0) / analyses.length)
    : 0;
  return (
    <>
      <PageHeading
        en="Risk Assessment"
        ar="تقييم المخاطر"
        subtitle="Transparent, deterministic scoring with source confidence and human verification."
        subtitleAr="تقييم حتمي شفاف مع ثقة المصدر والتحقق البشري."
      />
      <div className="notice">
        {t(
          "Risk score = domain severity (0–85) + regional cross-category correlation (0–6), capped at 100. This is an operational demonstration, not a national threat estimate.",
          "درجة المخاطر = شدة المجال (0–85) + الارتباط الإقليمي بين الفئات (0–6)، بحد أقصى 100. هذا عرض عملياتي وليس تقديراً للتهديد الوطني.",
        )}
      </div>
      <div className="dashboard-grid mb-5">
        <RegionRisk />
        <article className="agent-card">
          <Activity size={24} className="text-cyan" />
          <h3>{t("Aggregate Event Risk", "المخاطر الإجمالية للأحداث")}</h3>
          <div className="report-value">
            {mean}
            <span className="text-base text-muted-foreground"> / 100</span>
          </div>
          <p>
            {t(
              "Mean score across current events. Source confidence is separate from severity; simulated events remain unverified.",
              "متوسط درجات الأحداث الحالية. ثقة المصدر مستقلة عن الشدة؛ الأحداث المحاكاة تظل غير مؤكدة.",
            )}
          </p>
        </article>
      </div>
      <section className="panel">
        <div className="panel-head">
          <h2>{t("Prioritized risk register", "سجل المخاطر حسب الأولوية")}</h2>
        </div>
        <EventsTable
          events={[...events].sort(
            (a, b) =>
              (analyses.find((x) => x.event.id === b.id)?.score ?? 0) -
              (analyses.find((x) => x.event.id === a.id)?.score ?? 0),
          )}
        />
      </section>
    </>
  );
}
export function ReportsPage() {
  const { t, events, analyses, audit, approved } = useMonitoring();
  return (
    <>
      <PageHeading
        en="Reports & Analytics"
        ar="التقارير والتحليلات"
        subtitle="Traceable reports with explicit provenance, confidence, and decision history."
        subtitleAr="تقارير قابلة للتتبع مع مصادر وثقة وسجل قرارات واضح."
      />
      <div className="agent-grid mb-5">
        {[
          {
            name: "National situation report",
            ar: "تقرير الوضع الوطني",
            icon: Globe,
            data: { mode: "demonstration", events, analyses },
            description: t(
              "All events, regional assessments and source labels.",
              "جميع الأحداث والتقييمات الإقليمية وتصنيفات المصادر.",
            ),
          },
          {
            name: "Agent decision audit",
            ar: "سجل قرارات الوكلاء",
            icon: Network,
            data: { mode: "session audit", audit },
            description: t(
              "Structured decisions from the six agents and human reviews.",
              "قرارات منظمة من الوكلاء الستة والمراجعات البشرية.",
            ),
          },
          {
            name: "Human review register",
            ar: "سجل المراجعة البشرية",
            icon: ShieldCheck,
            data: { approvedEventIds: [...approved], noResponsesExecuted: true },
            description: t(
              "Approved recommendations. No response action is executed.",
              "التوصيات الموافق عليها. لم يُنفّذ أي إجراء استجابة.",
            ),
          },
        ].map((r, i) => (
          <article className="agent-card" key={r.name}>
            <r.icon size={24} className="text-primary" />
            <h3>{t(r.name, r.ar)}</h3>
            <p>{r.description}</p>
            <Button
              variant="outline"
              size="sm"
              className="mt-5"
              onClick={() =>
                downloadReport(`LNIMC-report-${i + 1}.json`, {
                  generatedAt: new Date().toISOString(),
                  ...r.data,
                })
              }
            >
              <Download />
              {t("Download JSON", "تنزيل JSON")}
            </Button>
          </article>
        ))}
      </div>
      <div className="lower-grid" style={{ marginTop: 0 }}>
        <ActivityChart />
        <RegionRisk />
      </div>
      <div className="notice section-gap">
        {t(
          "Reports are generated from the current browser session. This demonstration does not offer authenticated access or durable audit storage. Export before closing the session.",
          "تُنشأ التقارير من جلسة المتصفح الحالية. لا يوفر العرض وصولاً موثقاً أو تخزيناً دائماً للسجلات. صدّر قبل إغلاق الجلسة.",
        )}
      </div>
    </>
  );
}
export function SettingsPage() {
  const {
    t,
    language,
    setLanguage,
    events,
    setEvents,
    sources,
    liveLoading,
    refreshLive,
    refreshIntel,
    intelLoading,
    dataMode,
    setDataMode,
  } = useMonitoring();
  const [notify, setNotify] = useState<string>("default");
  useEffect(() => {
    setNotify(typeof Notification === "undefined" ? "unsupported" : Notification.permission);
  }, []);
  const [authorized, setAuthorized] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  async function importFile(file: File | undefined) {
    if (!file) return;
    setSuccess(false);
    try {
      if (file.size > 2000000) throw new Error("File must be smaller than 2 MB.");
      const imported = parseSecurityImport(await file.text(), file.name, authorized);
      if (imported.some((row) => events.some((e) => e.id === row.id)))
        throw new Error("One or more event IDs already exist.");
      setEvents((prev) => [...imported, ...prev]);
      setSuccess(true);
      setMessage(
        t(
          `${imported.length} authorized security events imported and geographically validated.`,
          `${imported.length} أحداث أمنية معتمدة تم استيرادها والتحقق من مواقعها.`,
        ),
      );
    } catch (error) {
      setMessage(
        language === "en"
          ? error instanceof Error
            ? error.message
            : "Import rejected"
          : t(
              "تم رفض الاستيراد. تحقق من الإذن والتنسيق والمعرفات الفريدة والإحداثيات داخل ليبيا.",
              "تم رفض الاستيراد. تحقق من الإذن والتنسيق والمعرفات الفريدة والإحداثيات داخل ليبيا.",
            ),
      );
    }
    if (fileRef.current) fileRef.current.value = "";
  }
  const connected = events.some((e) => e.source === "Connected Security Data");
  return (
    <>
      <PageHeading
        en="Settings & Data Sources"
        ar="الإعدادات ومصادر البيانات"
        subtitle="Connection transparency, authorized imports, and workspace preferences."
        subtitleAr="شفافية الاتصال والاستيراد المعتمد وتفضيلات مساحة العمل."
      />
      <section className="panel">
        <div className="panel-head">
          <h2>
            <Zap size={16} className="text-cyan" />
            {t("Data source connections", "اتصالات مصادر البيانات")}
          </h2>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              void refreshLive();
              void refreshIntel(true);
            }}
            disabled={liveLoading || intelLoading}
          >
            <RefreshCw className={liveLoading || intelLoading ? "animate-spin" : ""} />
            {t("Test connections", "اختبر الاتصالات")}
          </Button>
        </div>
        {sources.map((s) => (
          <div key={s.id} className="source-row">
            <div className="stat-icon text-cyan">
              <Globe size={17} />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="text-sm">{s.name}</h3>
              <p>
                {s.message}
                {s.status === "Connected" || s.status === "Delayed"
                  ? ` · ${s.count} ${t("records", "سجل")}`
                  : ""}
              </p>
              <p className="text-[10px] text-muted-foreground font-mono">
                {t("Checked", "فُحص")} {s.checkedAt.slice(0, 16).replace("T", " ")} UTC ·{" "}
                {t("last success", "آخر نجاح")}{" "}
                {s.lastSuccessAt ? `${s.lastSuccessAt.slice(0, 16).replace("T", " ")} UTC` : "—"}
              </p>
            </div>
            <SourceStatusBadge s={s} />
          </div>
        ))}
        {sources.length === 0 && (
          <p className="p-4 text-xs text-muted-foreground">
            {liveLoading
              ? t("Checking sources…", "جارٍ فحص المصادر…")
              : t("Not checked yet.", "لم يُفحص بعد.")}
          </p>
        )}
        <div className="source-row">
          <div className="stat-icon text-cyan">
            <ShieldCheck size={17} />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-sm">{t("Authorized security logs", "السجلات الأمنية المعتمدة")}</h3>
            <p>
              {t(
                "CSV / JSON uploads below. Live device monitoring arrives with the Integrations page (Wazuh).",
                "رفع ملفات CSV / JSON أدناه. المراقبة المباشرة للأجهزة تأتي مع صفحة التكاملات (Wazuh).",
              )}
            </p>
          </div>
          <span className={`source-status ${connected ? "Connected" : "Disconnected"}`}>
            {connected ? t("Imported", "مستورد") : t("Disconnected", "غير متصل")}
          </span>
        </div>
      </section>
      <section className="panel section-gap">
        <div className="panel-head">
          <h2>
            <LockKeyhole size={16} className="text-primary" />
            {t("Data mode and alerts", "وضع البيانات والتنبيهات")}
          </h2>
        </div>
        <div className="source-row">
          <div className="flex-1 min-w-0">
            <h3 className="text-sm">{t("Show demo scenarios", "إظهار سيناريوهات تجريبية")}</h3>
            <p>
              {t(
                "Off in production. When on, eight labelled sample events are added for training; they never mix silently with real data.",
                "مطفأ في التشغيل الفعلي. عند تشغيله تُضاف ثمانية أحداث تجريبية موسومة للتدريب، ولا تختلط بالبيانات الحقيقية دون علامة.",
              )}
            </p>
          </div>
          <Button
            size="sm"
            variant={dataMode === "demo" ? "secondary" : "outline"}
            onClick={() => setDataMode(dataMode === "demo" ? "live" : "demo")}
          >
            {dataMode === "demo" ? t("Demo on", "التجريبي مفعّل") : t("Live only", "مباشر فقط")}
          </Button>
        </div>
        <div className="source-row">
          <div className="flex-1 min-w-0">
            <h3 className="text-sm">{t("Browser notifications", "إشعارات المتصفح")}</h3>
            <p>
              {t(
                "Get a notification when a new high-severity fire, official warning or forecast appears. Data refreshes every 5 minutes while the page is open.",
                "استلم إشعاراً عند ظهور حريق أو تحذير رسمي أو توقع جديد عالي الخطورة. تتحدث البيانات كل 5 دقائق ما دامت الصفحة مفتوحة.",
              )}
            </p>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              if (typeof Notification === "undefined") return;
              void Notification.requestPermission().then(setNotify);
            }}
          >
            {notify === "granted"
              ? t("Enabled", "مفعّلة")
              : notify === "denied"
                ? t("Blocked in browser", "محظورة في المتصفح")
                : t("Enable", "فعّل")}
          </Button>
        </div>
      </section>
      <section className="panel section-gap">
        <div className="panel-head">
          <h2>
            <Upload size={16} className="text-primary" />
            {t("Import authorized security logs", "استيراد سجلات أمنية معتمدة")}
          </h2>
          <Button
            size="sm"
            variant="ghost"
            onClick={() =>
              downloadReport("LNIMC-security-import-example.json", [
                {
                  id: "LOG-001",
                  title: "Imported authentication indicator",
                  titleAr: "مؤشر مصادقة مستورد",
                  lat: 32.8872,
                  lng: 13.1913,
                  location: "Tripoli",
                  locationAr: "طرابلس",
                  severity: "Medium",
                  timestamp: new Date().toISOString(),
                  detail: "Authorized log evidence requiring analyst verification.",
                },
              ])
            }
          >
            <FileJson />
            {t("Sample format", "نموذج التنسيق")}
          </Button>
        </div>
        <div className="p-5">
          <div className="text-xs text-muted-foreground leading-7">
            {t(
              "Required fields: id, title, lat, lng, location, severity (High / Medium / Low), timestamp (ISO 8601). Optional: detail, titleAr, locationAr, detailAr. Maximum 1,000 rows / 2 MB. Coordinates outside Libya and duplicate IDs are rejected.",
              "الحقول المطلوبة: id، title، lat، lng، location، severity (High / Medium / Low)، timestamp (ISO 8601). اختياري: detail، titleAr، locationAr، detailAr. بحد أقصى 1000 صف / 2 ميغابايت. تُرفض الإحداثيات خارج ليبيا والمعرفات المكررة.",
            )}
          </div>
          <label className="flex items-center gap-3 my-5 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={authorized}
              onChange={(e) => setAuthorized(e.target.checked)}
              className="accent-primary size-4"
            />
            {t(
              "I am authorized to access and import these security logs.",
              "أنا مخول بالوصول إلى هذه السجلات الأمنية واستيرادها.",
            )}
          </label>
          <input
            ref={fileRef}
            type="file"
            accept=".csv,.json"
            className="sr-only"
            aria-label={t("Security log file", "ملف السجل الأمني")}
            onChange={(e) => void importFile(e.target.files?.[0])}
          />
          <Button disabled={!authorized} onClick={() => fileRef.current?.click()}>
            <Upload />
            {t("Choose CSV or JSON", "اختيار CSV أو JSON")}
          </Button>
          {message && (
            <div
              role="status"
              className={`mt-4 text-xs ${success ? "text-success" : "text-destructive"}`}
            >
              {message}
            </div>
          )}
        </div>
      </section>
      <section className="panel section-gap">
        <div className="panel-head">
          <h2>
            <LockKeyhole size={16} className="text-primary" />
            {t("Workspace & safety", "مساحة العمل والسلامة")}
          </h2>
        </div>
        <div className="source-row">
          <div className="flex-1">
            <h3 className="text-sm">{t("Interface language", "لغة الواجهة")}</h3>
            <p>
              {t(
                "Arabic uses a right-to-left workspace.",
                "تستخدم العربية مساحة عمل من اليمين إلى اليسار.",
              )}
            </p>
          </div>
          <Button
            size="sm"
            variant={language === "en" ? "secondary" : "ghost"}
            onClick={() => setLanguage("en")}
          >
            English
          </Button>
          <Button
            size="sm"
            variant={language === "ar" ? "secondary" : "ghost"}
            onClick={() => setLanguage("ar")}
          >
            العربية
          </Button>
        </div>
        <div className="source-row">
          <ShieldCheck size={21} className="text-success" />
          <div>
            <h3 className="text-sm">{t("Human approval enforced", "الموافقة البشرية إلزامية")}</h3>
            <p>
              {t(
                "Recommendations only. No automated blocking. Session-scoped demo data and audit.",
                "توصيات فقط. لا حظر تلقائياً. البيانات والسجلات التجريبية ضمن الجلسة.",
              )}
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
