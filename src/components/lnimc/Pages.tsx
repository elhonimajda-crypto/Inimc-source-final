import { useRef, useState } from "react";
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
import { categoryArabic, regionArabic, sourceArabic, type MonitoringEvent } from "@/lib/monitoring";
import { parseSecurityImport, downloadReport } from "@/lib/imports";
import { fetchLibyaWeather } from "@/lib/weather";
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
                  {language === "en" ? e.source : sourceArabic[e.source]}
                </span>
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
export function ClimatePage() {
  const { t, events, setEvents, weatherStatus, setWeatherStatus } = useMonitoring();
  const [error, setError] = useState("");
  async function refresh() {
    setWeatherStatus("loading");
    setError("");
    try {
      const data = await fetchLibyaWeather();
      setEvents((prev) => [...data, ...prev.filter((e) => !e.id.startsWith("LIVE-WEATHER-"))]);
      setWeatherStatus("live");
    } catch {
      setWeatherStatus("unavailable");
      setError(
        t(
          "Open-Meteo could not be reached. Existing observations retain their source timestamps; no live coverage is claimed.",
          "تعذر الاتصال بـ Open-Meteo. تحتفظ الأرصاد الحالية بطوابعها الزمنية؛ لا يُدّعى وجود تغطية مباشرة.",
        ),
      );
    }
  }
  return (
    <>
      <PageHeading
        en="Climate & Weather Monitoring"
        ar="مراقبة المناخ والطقس"
        subtitle="Weather observations, environmental indicators, and wildfire preparedness."
        subtitleAr="أرصاد الطقس والمؤشرات البيئية والاستعداد لحرائق الغابات."
      >
        <Button size="sm" onClick={() => void refresh()} disabled={weatherStatus === "loading"}>
          <RefreshCw />
          {weatherStatus === "loading"
            ? t("Connecting…", "جارٍ الاتصال…")
            : t("Fetch live weather", "جلب الطقس المباشر")}
        </Button>
      </PageHeading>
      {error && (
        <div role="alert" className="notice">
          {error}
        </div>
      )}
      <div className="agent-grid mb-5">
        {["Tripoli", "Benghazi", "Sabha"].map((city) => {
          const live = events.find((e) => e.id === `LIVE-WEATHER-${city}`);
          return (
            <article className="agent-card" key={city}>
              <div className="flex justify-between items-center">
                <CloudSun className="text-cyan" size={22} />
                <span
                  className={
                    live ? "text-success text-[10px]" : "text-muted-foreground text-[10px]"
                  }
                >
                  {live
                    ? t("Live API Data", "بيانات مباشرة")
                    : t("Unavailable Data", "بيانات غير متاحة")}
                </span>
              </div>
              <h3>
                {t(city, city === "Tripoli" ? "طرابلس" : city === "Benghazi" ? "بنغازي" : "سبها")}
              </h3>
              <div className="report-value">{live ? `${live.value}°C` : "— °C"}</div>
              <p>
                {live
                  ? t(live.detail, live.detailAr)
                  : t("Open-Meteo · not connected", "Open-Meteo · غير متصل")}
              </p>
              {live && (
                <p className="mt-2 font-mono">
                  {live.timestamp.slice(0, 16).replace("T", " ")} UTC
                </p>
              )}
            </article>
          );
        })}
      </div>
      <div className="notice">
        {t(
          "NASA FIRMS and GDACS are not connected. Wildfire and disaster scenarios remain simulated. Open-Meteo provides modeled observations, not confirmed emergency alerts.",
          "ناسا FIRMS وGDACS غير متصلين. تظل سيناريوهات الحرائق والكوارث محاكاة. يوفر Open-Meteo أرصاداً نموذجية وليست تنبيهات طوارئ مؤكدة.",
        )}
      </div>
      <section className="panel">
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
  const { t, language, setLanguage, events, setEvents, weatherStatus } = useMonitoring();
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
          <span className="demo-tag">{t("NO PAID SERVICES", "لا خدمات مدفوعة")}</span>
        </div>
        {[
          {
            name: "Open-Meteo",
            desc: t(
              "Free modeled weather observations for Tripoli, Benghazi, and Sabha.",
              "أرصاد طقس نموذجية مجانية لطرابلس وبنغازي وسبها.",
            ),
            status:
              weatherStatus === "live"
                ? t("Live API Data", "بيانات مباشرة")
                : t("Unavailable Data", "بيانات غير متاحة"),
            available: weatherStatus === "live",
          },
          {
            name: "NASA FIRMS",
            desc: t(
              "Wildfire endpoint prepared. API credentials and a secure connection are not configured.",
              "نقطة اتصال الحرائق معدة. بيانات الاعتماد والاتصال الآمن غير مهيأين.",
            ),
            status: t("Unavailable Data", "بيانات غير متاحة"),
            available: false,
          },
          {
            name: "GDACS",
            desc: t(
              "Disaster feed identified; adapter not connected. No active disaster feed is claimed.",
              "مصدر الكوارث محدد؛ المحول غير متصل. لا يُدّعى وجود مصدر كوارث نشط.",
            ),
            status: t("Unavailable Data", "بيانات غير متاحة"),
            available: false,
          },
          {
            name: t("Authorized security logs", "السجلات الأمنية المعتمدة"),
            desc: t(
              "CSV / JSON uploads only. No live network sensors are connected.",
              "تحميل CSV / JSON فقط. لا توجد حساسات شبكة مباشرة متصلة.",
            ),
            status: connected
              ? t("Connected Security Data", "بيانات أمنية متصلة")
              : t("Unavailable Data", "بيانات غير متاحة"),
            available: connected,
          },
        ].map((s) => (
          <div key={s.name} className="source-row">
            <div className="stat-icon text-cyan">
              <Globe size={17} />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="text-sm">{s.name}</h3>
              <p>{s.desc}</p>
            </div>
            <span
              className={`text-[10px] whitespace-nowrap ${s.available ? "text-success" : "text-muted-foreground"}`}
            >
              {s.status}
            </span>
            {s.name === "Open-Meteo" && (
              <Button asChild variant="outline" size="sm">
                <Link to="/climate">
                  <ArrowUpRight />
                  {t("Weather", "الطقس")}
                </Link>
              </Button>
            )}
          </div>
        ))}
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
