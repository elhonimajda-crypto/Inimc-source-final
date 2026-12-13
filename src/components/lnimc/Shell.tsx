import { useState, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard,
  Map,
  ShieldCheck,
  CloudSun,
  Network,
  TriangleAlert,
  ChartNoAxesCombined,
  FileText,
  Settings,
  Bell,
  ChevronDown,
  Menu,
  X,
  Globe,
  Shield,
  Radio,
  CircleHelp,
  Check,
  Eye,
  Newspaper,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMonitoring } from "./store";
import { Toaster } from "@/components/ui/sonner";
import { VoiceAssistant } from "./VoiceAssistant";
import { eventKind, kindLabel, regionArabic, sourceArabic, severityArabic } from "@/lib/monitoring";
export const navigation = [
  { path: "/", en: "National Overview", ar: "نظرة وطنية عامة", icon: LayoutDashboard },
  { path: "/map", en: "Interactive Libya Map", ar: "خريطة ليبيا التفاعلية", icon: Map },
  { path: "/cybersecurity", en: "Cybersecurity", ar: "الأمن السيبراني", icon: ShieldCheck },
  { path: "/climate", en: "Climate & Weather", ar: "المناخ والطقس", icon: CloudSun },
  {
    path: "/intelligence",
    en: "Open-Source Intelligence",
    ar: "الاستخبارات المفتوحة",
    icon: Newspaper,
  },
  { path: "/agents", en: "Multi-Agent Center", ar: "مركز الوكلاء المتعددين", icon: Network },
  { path: "/incidents", en: "Threats & Incidents", ar: "التهديدات والحوادث", icon: TriangleAlert },
  { path: "/risk", en: "Risk Assessment", ar: "تقييم المخاطر", icon: ChartNoAxesCombined },
  { path: "/reports", en: "Reports & Analytics", ar: "التقارير والتحليلات", icon: FileText },
  { path: "/settings", en: "Settings", ar: "الإعدادات", icon: Settings },
] as const;
export function OperationsShell({ children }: { children: ReactNode }) {
  const {
    t,
    language,
    setLanguage,
    selected,
    select,
    analyses,
    approved,
    approve,
    audit,
    events,
    dataMode,
    sources,
  } = useMonitoring();
  const [open, setOpen] = useState(false);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const current = navigation.find((n) => n.path === pathname);
  const analysis = analyses.find((a) => a.event.id === selected?.id);
  return (
    <div className="app-shell" dir={language === "ar" ? "rtl" : "ltr"}>
      {open && (
        <div className="fixed inset-0 z-40 bg-background/80" onClick={() => setOpen(false)} />
      )}
      <aside className={`sidebar ${open ? "open" : ""}`}>
        <Link to="/" className="brand" onClick={() => setOpen(false)}>
          <div className="flex items-center gap-3">
            <div className="brand-symbol">
              <Shield size={27} strokeWidth={1.5} />
            </div>
            <div>
              <div className="brand-name">
                LNIMC<span className="text-primary">.</span>
              </div>
              <div className="text-[9px] text-cyan mt-1 tracking-[1.2px]">
                {t("NATIONAL MONITORING", "الرصد الوطني")}
              </div>
            </div>
          </div>
          <div className="brand-subtitle">
            {t("Libya National Intelligence", "المركز الوطني الليبي للاستخبارات")}
            <br />
            {t("& Monitoring Center", "والرصد")}
          </div>
        </Link>
        <div className="nav-label">{t("OPERATIONS WORKSPACE", "مساحة العمليات")}</div>
        <nav aria-label={t("Main navigation", "التنقل الرئيسي")}>
          {navigation.map((n, i) => (
            <div key={n.path}>
              {i === 8 && <div className="nav-label">{t("ADMINISTRATION", "الإدارة")}</div>}
              <Link
                to={n.path}
                className={`nav-link ${pathname === n.path ? "active" : ""}`}
                onClick={() => setOpen(false)}
              >
                <n.icon size={17} strokeWidth={1.6} />
                <span>{t(n.en, n.ar)}</span>
                {n.path === "/incidents" && (
                  <span className="ms-auto text-[10px] text-warning">
                    {String(events.filter((e) => e.severity === "High").length).padStart(2, "0")}
                  </span>
                )}
              </Link>
            </div>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="flex gap-2 items-center text-[11px]">
            <span className="status-dot" />
            {t("Analysis engine operational", "محرك التحليل يعمل")}
          </div>
          <div className="text-[10px] text-muted-foreground mt-2">
            {dataMode === "demo"
              ? t("Demo scenarios shown • v1.1.0", "تظهر سيناريوهات تجريبية • الإصدار 1.1.0")
              : t("Live sources • v1.1.0", "مصادر مباشرة • الإصدار 1.1.0")}
          </div>
          <div className="mt-4 pt-4 border-t border-border flex items-center gap-2 text-muted-foreground text-[10px]">
            <Shield size={12} />
            {t("Human-supervised operations", "عمليات بإشراف بشري")}
          </div>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div className="topbar-left">
            <Button
              variant="ghost"
              size="icon"
              className="mobile-menu"
              onClick={() => setOpen(!open)}
              aria-label={t("Toggle navigation", "فتح قائمة التنقل")}
            >
              <Menu />
            </Button>
            <Globe size={15} />
            <span>{t("National Operations", "العمليات الوطنية")}</span>
            <span className="text-border">/</span>
            <span className="text-foreground">{current ? t(current.en, current.ar) : "LNIMC"}</span>
          </div>
          <div className="topbar-right flex items-center gap-5">
            <div className="system-status text-[10px] text-success flex items-center gap-2">
              <span className="status-dot" />
              {t("Engine online", "المحرك متصل")}
            </div>
            {dataMode === "demo" ? (
              <span className="demo-tag">{t("DEMO MODE", "وضع العرض")}</span>
            ) : (
              <span className="text-[10px] text-muted-foreground">
                {t("Sources", "المصادر")} {sources.filter((s) => s.status === "Connected").length}/
                {sources.length || 3}
              </span>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setLanguage(language === "en" ? "ar" : "en")}
              aria-label={t("Switch to Arabic", "Switch to English")}
            >
              <Globe size={14} />
              {language === "en" ? "العربية" : "English"}
            </Button>
            <Button asChild variant="ghost" size="icon" title={t("View incidents", "عرض الحوادث")}>
              <Link to="/incidents">
                <Bell />
              </Link>
            </Button>
            <div className="border-s border-border ps-4 flex items-center gap-2">
              <div className="size-8 rounded-full bg-accent text-primary grid place-items-center text-[11px]">
                OP
              </div>
              <ChevronDown size={12} className="text-muted-foreground" />
            </div>
          </div>
        </header>
        <main className="main-content">
          {children}
          <footer className="footer">
            <span>
              © 2026 LNIMC ·{" "}
              {t(
                "Libya National Intelligence & Monitoring Center",
                "المركز الوطني الليبي للاستخبارات والرصد",
              )}
            </span>
            <span className="flex items-center gap-1.5">
              <CircleHelp size={11} />
              {t(
                "Every source is labelled · Human approval required",
                "كل مصدر موسوم · تتطلب موافقة بشرية",
              )}
            </span>
          </footer>
        </main>
      </div>
      {selected && (
        <div className="modal-backdrop" onClick={() => select(null)}>
          <section
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="event-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="panel-head">
              <h2 id="event-title">
                <Eye size={16} />
                {t("Event intelligence", "استخبارات الحدث")} · {selected.id}
              </h2>
              <Button
                size="icon"
                variant="ghost"
                aria-label={t("Close event", "إغلاق الحدث")}
                onClick={() => select(null)}
              >
                <X />
              </Button>
            </div>
            <div className="modal-body">
              <div className="flex items-start justify-between gap-4">
                <h3 className="text-lg">{t(selected.title, selected.titleAr)}</h3>
                <span className={`severity ${selected.severity}`}>
                  {language === "en" ? selected.severity : severityArabic[selected.severity]}
                </span>
              </div>
              <p className="mt-3">{t(selected.detail, selected.detailAr)}</p>
              <dl className="detail-grid">
                <div>
                  <dt>{t("LOCATION / REGION", "الموقع / المنطقة")}</dt>
                  <dd>
                    {t(selected.location, selected.locationAr)} ·{" "}
                    {language === "en" ? selected.region : regionArabic[selected.region]}
                  </dd>
                </div>
                <div>
                  <dt>{t("PROVENANCE", "مصدر البيانات")}</dt>
                  <dd>
                    {selected.providerUrl ? (
                      <a
                        href={selected.providerUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary underline"
                      >
                        {selected.provider ?? selected.source}
                      </a>
                    ) : (
                      (selected.provider ??
                      (language === "en" ? selected.source : sourceArabic[selected.source]))
                    )}
                    <div className="text-[10px] text-muted-foreground">
                      {t(...kindLabel[eventKind(selected)])}
                      {selected.confidence
                        ? ` · ${t("confidence", "الثقة")} ${selected.confidence}`
                        : ""}
                    </div>
                  </dd>
                </div>
                <div>
                  <dt>{t("COORDINATES", "الإحداثيات")}</dt>
                  <dd className="font-mono">
                    {selected.lat.toFixed(4)}, {selected.lng.toFixed(4)}
                  </dd>
                </div>
                <div>
                  <dt>{t("DETECTED / IMPORTED", "وقت الرصد / الاستيراد")}</dt>
                  <dd className="font-mono text-[11px]">
                    {(selected.observedAt ?? selected.timestamp).slice(0, 16).replace("T", " ")} UTC
                    <br />
                    {selected.importedAt
                      ? `${selected.importedAt.slice(0, 16).replace("T", " ")} UTC`
                      : "—"}
                  </dd>
                </div>
                <div>
                  <dt>{t("LAST UPDATE / VALID UNTIL", "آخر تحديث / صالح حتى")}</dt>
                  <dd className="font-mono text-[11px]">
                    {(selected.updatedAt ?? selected.importedAt ?? selected.timestamp)
                      .slice(0, 16)
                      .replace("T", " ")}{" "}
                    UTC
                    <br />
                    {selected.validUntil
                      ? `${selected.validUntil.slice(0, 16).replace("T", " ")} UTC`
                      : "—"}
                  </dd>
                </div>
                <div>
                  <dt>{t("RISK / CONFIDENCE", "المخاطر / الثقة")}</dt>
                  <dd>
                    {analysis?.score ?? "—"}/100 · {analysis?.confidence ?? "—"}%
                  </dd>
                </div>
                <div>
                  <dt>{t("VERIFICATION", "التحقق")}</dt>
                  <dd>
                    {analysis?.verified
                      ? t("Source observation verified", "تم التحقق من رصد المصدر")
                      : t("Unverified · review required", "غير مؤكد · يتطلب مراجعة")}
                  </dd>
                </div>
              </dl>
              <div className="border-t border-border pt-4">
                <h3 className="text-sm mb-2">
                  {t("Recommended response", "الاستجابة الموصى بها")}
                </h3>
                <p>
                  {language === "en"
                    ? analysis?.recommendation
                    : t(
                        "تحقق من الحدث لدى المصادر المعتمدة، وراجع السجلات أو الأرصاد ذات الصلة، ثم أبلغ المسؤول المختص. لا يُنفّذ أي إجراء تلقائياً.",
                        "تحقق من الحدث لدى المصادر المعتمدة، وراجع السجلات أو الأرصاد ذات الصلة، ثم أبلغ المسؤول المختص. لا يُنفّذ أي إجراء تلقائياً.",
                      )}
                </p>
              </div>
              <div className="notice mt-4">
                {t(
                  "Approval records a review decision only. It does not execute a response. Until the database phase, the audit trail is kept for this browser session only.",
                  "تسجل الموافقة قرار مراجعة فقط، ولا تنفذ استجابة. حتى تفعيل قاعدة البيانات، يُحفظ سجل التدقيق خلال جلسة المتصفح فقط.",
                )}
              </div>
              {approved.has(selected.id) ? (
                <div className="approval flex items-center gap-2">
                  <Check size={15} />
                  {t(
                    "Approved for human review · no action executed",
                    "تمت الموافقة للمراجعة البشرية · لم يُنفّذ أي إجراء",
                  )}
                </div>
              ) : (
                <Button onClick={() => approve(selected.id)}>
                  <Check />
                  {t("Approve recommendation for review", "الموافقة على التوصية للمراجعة")}
                </Button>
              )}
              <details className="mt-5 text-xs">
                <summary className="cursor-pointer text-muted-foreground">
                  {t("Agent outputs & decision audit", "مخرجات الوكلاء وسجل القرارات")}
                </summary>
                <pre dir="ltr" className="mt-3 overflow-auto text-[10px] text-muted-foreground">
                  {JSON.stringify(
                    {
                      outputs: analysis?.outputs,
                      audit: audit.filter((a) => a.eventId === selected.id).slice(0, 7),
                    },
                    null,
                    2,
                  )}
                </pre>
              </details>
            </div>
          </section>
        </div>
      )}
      <VoiceAssistant />
      <Toaster position="top-center" richColors />
    </div>
  );
}
