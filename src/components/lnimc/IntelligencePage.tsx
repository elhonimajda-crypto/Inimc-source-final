import { useState } from "react";
import { Download, ExternalLink, FileText, Newspaper, RefreshCw, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMonitoring } from "./store";
import { PageHeading } from "./Dashboard";
import { SourceStatusBadge } from "./Pages";
import { downloadReport } from "@/lib/imports";
import {
  domainLabel,
  domains,
  reportMarkdown,
  type Domain,
  type RiskLevel,
} from "@/lib/osint/analyze";

const levelAr: Record<RiskLevel, string> = {
  low: "منخفض",
  medium: "متوسط",
  high: "مرتفع",
  critical: "حرج",
};
const priorityAr = { immediate: "فوري", high: "عالٍ", routine: "اعتيادي" } as const;
const tierLabel = {
  official: ["Official", "رسمي"],
  press: ["Press", "صحافة"],
  social: ["Social page", "صفحة تواصل"],
} as const;

function downloadText(filename: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/markdown;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function IntelligencePage() {
  const { t, language, intel, intelLoading, refreshIntel } = useMonitoring();
  const ar = language === "ar";
  const [domain, setDomain] = useState<Domain | "all">("all");
  const report = intel?.report;
  const items = (intel?.items ?? []).filter((i) => domain === "all" || i.domain === domain);
  const stamp = report?.generatedAt.slice(0, 16).replace("T", " ");

  return (
    <>
      <PageHeading
        en="Open-Source Intelligence"
        ar="الاستخبارات من المصادر المفتوحة"
        subtitle="Libyan news and public Facebook pages, classified by domain, with risk assessment, recommendations and reports."
        subtitleAr="الأخبار الليبية وصفحات فيسبوك العامة، مصنفة حسب المجال، مع تقييم المخاطر والتوصيات والتقارير."
      >
        {intel?.sources.map((s) => (
          <SourceStatusBadge key={s.id} s={s} />
        ))}
        <Button size="sm" onClick={() => void refreshIntel(true)} disabled={intelLoading}>
          <RefreshCw className={intelLoading ? "animate-spin" : ""} />
          {intelLoading ? t("Collecting…", "جارٍ الجمع…") : t("Refresh now", "حدّث الآن")}
        </Button>
      </PageHeading>

      <div className="notice">
        {t(
          "Open sources are unverified. Scores show how strongly the public reporting points to a risk, not confirmed facts. Every recommendation is for human review; nothing is executed automatically. Only public pages and published news are collected, never private profiles.",
          "المصادر المفتوحة غير مؤكدة. الدرجات تقيس قوة ما يُنشر عن الخطر، وليست حقائق مؤكدة. كل توصية للمراجعة البشرية ولا يُنفّذ أي إجراء تلقائياً. تُجمع الصفحات العامة والأخبار المنشورة فقط، ولا تُجمع الحسابات الشخصية.",
        )}
      </div>
      {intel?.sources
        .filter((s) => s.status !== "Connected")
        .map((s) => (
          <div key={s.id} className="notice" role="status">
            {ar && s.id === "osint-facebook" && s.status === "Disconnected"
              ? "صفحات فيسبوك العامة غير متصلة: أضف المفتاح META_ACCESS_TOKEN (تطبيق Meta بصلاحية Page Public Content Access) وقائمة الصفحات OSINT_FACEBOOK_PAGES في إعدادات Lovable ← Secrets."
              : `${s.name}: ${s.message}`}
          </div>
        ))}
      {intel?.aiNote && (
        <div className="notice">
          {ar && !intel.aiUsed && intel.aiNote.startsWith("Lovable AI not enabled")
            ? "الذكاء الاصطناعي في Lovable غير مفعّل: استُخدم التصنيف بالقواعد."
            : intel.aiNote}
        </div>
      )}

      {!intel && (
        <section className="panel">
          <p className="p-6 text-center text-muted-foreground">
            {intelLoading
              ? t("Collecting and analysing open sources…", "جمع المصادر المفتوحة وتحليلها…")
              : t(
                  "The intelligence cycle has not answered yet.",
                  "لم تصل نتيجة دورة الاستخبارات بعد.",
                )}
          </p>
        </section>
      )}

      {report && (
        <>
          <div className="agent-grid mb-5">
            {report.assessments.map((a) => (
              <button
                type="button"
                key={a.domain}
                className={`agent-card intel-card ${domain === a.domain ? "active" : ""}`}
                onClick={() => setDomain(domain === a.domain ? "all" : a.domain)}
                aria-pressed={domain === a.domain}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3>{domainLabel[a.domain][ar ? 1 : 0]}</h3>
                  <span className={`level-chip ${a.level}`}>{ar ? levelAr[a.level] : a.level}</span>
                </div>
                <div className="intel-score">
                  {a.score}
                  <small>/100</small>
                </div>
                <div className="intel-bar">
                  <span className={a.level} style={{ width: `${a.score}%` }} />
                </div>
                <p>
                  {a.items} {t("report(s)", "خبر")}
                </p>
              </button>
            ))}
          </div>

          <div className="intel-grid">
            <section className="panel">
              <div className="panel-head">
                <h2>
                  <FileText size={16} className="text-primary" />
                  {t("Situation summary", "ملخص الوضع")}
                </h2>
                <span className="text-[10px] text-muted-foreground font-mono">
                  {stamp} UTC · {report.narrativeBy === "ai" ? "AI" : t("rules", "قواعد")}
                </span>
              </div>
              <p className="px-4 py-3 text-sm whitespace-pre-line leading-relaxed">
                {ar ? report.narrativeAr : report.narrativeEn}
              </p>
              <div className="flex flex-wrap gap-2 px-4 pb-4">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    downloadText(
                      `LNIMC-intel-${report.generatedAt.slice(0, 10)}-${language}.md`,
                      reportMarkdown(report, intel.items, ar ? "ar" : "en"),
                    )
                  }
                >
                  <Download />
                  {t("Report (Markdown)", "التقرير (Markdown)")}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    downloadReport(`LNIMC-intel-${report.generatedAt.slice(0, 10)}.json`, {
                      report,
                      items: intel.items,
                      sources: intel.sources,
                    })
                  }
                >
                  <Download />
                  JSON
                </Button>
              </div>
            </section>
            <section className="panel">
              <div className="panel-head">
                <h2>
                  <ShieldAlert size={16} className="text-primary" />
                  {t("Recommendations (human review)", "التوصيات (للمراجعة البشرية)")}
                </h2>
              </div>
              <ul className="intel-recs">
                {report.recommendations.map((r) => (
                  <li key={r.domain}>
                    <span
                      className={`level-chip ${r.priority === "immediate" ? "critical" : r.priority === "high" ? "high" : "medium"}`}
                    >
                      {ar ? priorityAr[r.priority] : r.priority}
                    </span>{" "}
                    <strong>{domainLabel[r.domain][ar ? 1 : 0]}:</strong> {ar ? r.textAr : r.textEn}
                  </li>
                ))}
                {report.recommendations.length === 0 && (
                  <li className="text-muted-foreground">
                    {t("No domain above low risk.", "لا يوجد مجال فوق مستوى المخاطر المنخفض.")}
                  </li>
                )}
              </ul>
            </section>
          </div>

          <section className="panel section-gap">
            <div className="panel-head">
              <h2>
                <Newspaper size={16} className="text-primary" />
                {t("Collected reports", "الأخبار المجمّعة")} ({items.length})
              </h2>
              <div className="flex flex-wrap gap-1">
                {(["all", ...domains] as const).map((d) => (
                  <Button
                    key={d}
                    size="sm"
                    variant={domain === d ? "default" : "outline"}
                    onClick={() => setDomain(d)}
                  >
                    {d === "all" ? t("All", "الكل") : domainLabel[d][ar ? 1 : 0]}
                  </Button>
                ))}
              </div>
            </div>
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>{t("Risk", "المخاطر")}</th>
                    <th>{t("Domain", "المجال")}</th>
                    <th>{t("Report", "الخبر")}</th>
                    <th>{t("Place", "المكان")}</th>
                    <th>{t("Sources", "المصادر")}</th>
                    <th>{t("Published", "النشر")}</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((i) => (
                    <tr key={i.id}>
                      <td className="font-mono">{i.risk.toFixed(0)}</td>
                      <td className="whitespace-nowrap">{domainLabel[i.domain][ar ? 1 : 0]}</td>
                      <td>
                        <a
                          href={i.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="intel-link"
                        >
                          {ar ? i.summaryAr : i.summaryEn}
                          <ExternalLink size={11} />
                        </a>
                      </td>
                      <td className="whitespace-nowrap">
                        {i.place ? t(i.place.name, i.place.ar) : t("Libya", "ليبيا")}
                      </td>
                      <td className="text-[10px]">
                        {i.sourceName} · {tierLabel[i.tier][ar ? 1 : 0]}
                        {i.corroboration > 1 &&
                          ` · ${t(`${i.corroboration} outlets`, `${i.corroboration} مصادر`)}`}
                      </td>
                      <td className="font-mono text-[10px] whitespace-nowrap">
                        {i.publishedAt.slice(0, 16).replace("T", " ")}
                      </td>
                    </tr>
                  ))}
                  {items.length === 0 && (
                    <tr>
                      <td colSpan={6} className="text-center text-muted-foreground">
                        {t("No reports in this domain.", "لا توجد أخبار في هذا المجال.")}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <p className="px-4 py-3 text-[10px] text-muted-foreground">
              {t(
                `${intel.collected} items collected in the last ${report.periodHours} h. Risk = severity × source credibility × recency; method in docs/methodology.md.`,
                `${intel.collected} مادة جُمعت خلال آخر ${report.periodHours} ساعة. المخاطر = الشدة × مصداقية المصدر × حداثة الخبر؛ الطريقة في docs/methodology.md.`,
              )}
            </p>
          </section>
        </>
      )}
    </>
  );
}
