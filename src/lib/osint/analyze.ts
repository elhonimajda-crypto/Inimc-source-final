// Turns collected open-source stories into classified items, domain risk scores, recommendations
// and a report. The rule-based classifier always runs (free); the AI classifier refines it when
// Lovable AI is enabled. Scores are computed by fixed rules (docs/methodology.md §7), never by the model.
import { identifyRegion, type MonitoringEvent } from "@/lib/monitoring";
import { libyanPlaces, type Place } from "@/lib/assistant/places";
import { normalizeArabic, type SourceTier, type Story } from "./collect";

export const domains = ["security", "political", "air", "maritime", "land", "weather"] as const;
export type Domain = (typeof domains)[number];
export const domainLabel: Record<Domain, [string, string]> = {
  security: ["Security", "أمني"],
  political: ["Political", "سياسي"],
  air: ["Air", "جوي"],
  maritime: ["Maritime", "بحري"],
  land: ["Land & borders", "بري وحدودي"],
  weather: ["Weather conditions", "أحوال جوية"],
};
export type Severity = "High" | "Medium" | "Low";

export interface IntelItem {
  id: string;
  domain: Domain;
  severity: Severity;
  place: Place | null;
  summaryAr: string;
  summaryEn: string;
  text: string;
  url: string;
  sourceName: string;
  tier: SourceTier;
  corroboration: number;
  sources: { name: string; url: string }[];
  publishedAt: string;
  classifiedBy: "rules" | "ai";
  risk: number;
}

const kw: Record<Domain, string[]> = {
  security: [
    "اشتباك",
    "مسلح",
    "هجوم",
    "اغتيال",
    "خطف",
    "اختطاف",
    "اعتقال",
    "قتلي",
    "قتيل",
    "انفجار",
    "امني",
    "الامن",
    "رصاص",
    "تهريب",
    "الداخليه",
    "مليشي",
    "تشكيلات",
    "ارهاب",
    "clash",
    "armed",
    "attack",
    "kidnap",
    "explosion",
    "security",
    "militia",
    "killed",
    "smuggl",
  ],
  political: [
    "حكومه",
    "البرلمان",
    "مجلس النواب",
    "الرئاسي",
    "انتخاب",
    "البعثه الامميه",
    "الامم المتحده",
    "رئيس الوزراء",
    "وزير",
    "اتفاق",
    "حوار",
    "سياسي",
    "مجلس الدوله",
    "government",
    "parliament",
    "election",
    "minister",
    "unsmil",
    "political",
  ],
  air: [
    "مطار",
    "طيران",
    "رحله جويه",
    "رحلات",
    "الاجواء",
    "طائره",
    "مسيره",
    "مسيرات",
    "الملاحه الجويه",
    "airport",
    "flight",
    "airspace",
    "aircraft",
    "drone",
    "aviation",
  ],
  maritime: [
    "ميناء",
    "موانئ",
    "خفر السواحل",
    "قارب",
    "مهاجرين",
    "سفينه",
    "ناقله",
    "بحري",
    "البحر",
    "المتوسط",
    "port",
    "coast guard",
    "migrant",
    "vessel",
    "tanker",
    "maritime",
    "boat",
  ],
  land: [
    "معبر",
    "منفذ",
    "الحدود",
    "حدودي",
    "شاحنات",
    "قافله",
    "الطريق",
    "طريق",
    "راس اجدير",
    "border",
    "crossing",
    "highway",
    "road",
    "convoy",
    "checkpoint",
  ],
  weather: [
    "امطار",
    "الارصاد",
    "طقس",
    "سيول",
    "رياح",
    "الحاله الجويه",
    "تحذير جوي",
    "عاصفه",
    "فيضان",
    "غبار",
    "منخفض جوي",
    "الاوديه",
    "rain",
    "storm",
    "flood",
    "weather",
    "wind",
  ],
};
const high = [
  "قتلي",
  "قتيل",
  "انفجار",
  "اشتباك",
  "هجوم",
  "اغتيال",
  "خطف",
  "اختطاف",
  "غرق",
  "تحطم",
  "قصف",
  "killed",
  "dead",
  "clash",
  "explosion",
  "attack",
  "crash",
  "sank",
  "shelling",
];
const medium = [
  "اعتقال",
  "اغلاق",
  "تعليق",
  "توتر",
  "احتجاج",
  "مظاهره",
  "تحذير",
  "استنفار",
  "ضبط",
  "arrest",
  "closure",
  "closed",
  "suspend",
  "protest",
  "tension",
  "warning",
  "seized",
];

// Whole-word matching, allowing Arabic prefixes (و ف ب ل ك + ال), so "مطار" does not match "أمطار".
const patterns = new Map<string, RegExp>();
function wordRe(w: string) {
  let re = patterns.get(w);
  if (!re) {
    const core = w.replace(/^ال/, "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    re = /[a-z]/.test(w)
      ? new RegExp(`(^|[^a-z])${core}`)
      : new RegExp(`(^|\\s)[وفبلك]?(ال)?${core}`);
    patterns.set(w, re);
  }
  return re;
}
const has = (text: string, words: string[]) => words.filter((w) => wordRe(w).test(text)).length;

export function findPlaceIn(text: string): Place | null {
  const n = normalizeArabic(text);
  for (const p of libyanPlaces)
    if (n.includes(normalizeArabic(p.ar)) || n.includes(p.name.toLowerCase())) return p;
  return null;
}

/** Free keyword classifier; null when the story is not about any monitored domain. */
export function classifyByRules(text: string): { domain: Domain; severity: Severity } | null {
  const n = normalizeArabic(text);
  const scored = domains.map((d) => [d, has(n, kw[d])] as const).sort((a, b) => b[1] - a[1]);
  const [domain, hits] = scored[0]!;
  if (hits === 0) return null;
  const severity: Severity = has(n, high) ? "High" : has(n, medium) ? "Medium" : "Low";
  return { domain, severity };
}

export const tierWeight: Record<SourceTier, number> = { official: 0.9, press: 0.7, social: 0.5 };
const severityWeight: Record<Severity, number> = { High: 0.8, Medium: 0.5, Low: 0.2 };

/** r = 100 × severity × credibility × recency; credibility +0.1 per extra independent source (max 1). */
export function itemRisk(
  severity: Severity,
  tier: SourceTier,
  corroboration: number,
  publishedAt: string,
  now = Date.now(),
) {
  const credibility = Math.min(1, tierWeight[tier] + 0.1 * Math.max(0, corroboration - 1));
  const ageHours = Math.max(0, (now - Date.parse(publishedAt)) / 3_600_000);
  const recency = Math.exp(-ageHours / 48);
  return Math.round(100 * severityWeight[severity] * credibility * recency * 10) / 10;
}

export function storyToItem(
  story: Story,
  c: {
    domain: Domain;
    severity: Severity;
    place?: Place | null;
    summaryAr?: string;
    summaryEn?: string;
  },
  by: "rules" | "ai",
  now = Date.now(),
): IntelItem {
  const tiers = story.items.map((i) => i.source.tier);
  const tier: SourceTier = tiers.includes("official")
    ? "official"
    : tiers.includes("press")
      ? "press"
      : "social";
  return {
    id: story.id,
    domain: c.domain,
    severity: c.severity,
    place: c.place === undefined ? findPlaceIn(story.lead.text) : c.place,
    summaryAr: c.summaryAr ?? story.lead.text,
    summaryEn: c.summaryEn ?? story.lead.text,
    text: story.lead.text,
    url: story.lead.url,
    sourceName: story.lead.outlet ?? story.lead.source.name,
    tier,
    corroboration: story.corroboration,
    sources: story.items.map((i) => ({ name: i.outlet ?? i.source.name, url: i.url })),
    publishedAt: story.lead.publishedAt,
    classifiedBy: by,
    risk: itemRisk(c.severity, tier, story.corroboration, story.lead.publishedAt, now),
  };
}

export type RiskLevel = "low" | "medium" | "high" | "critical";
export const riskLevel = (score: number): RiskLevel =>
  score >= 70 ? "critical" : score >= 45 ? "high" : score >= 25 ? "medium" : "low";

export interface DomainAssessment {
  domain: Domain;
  score: number;
  level: RiskLevel;
  items: number;
  top: IntelItem[];
}
/** Domain score = strongest report + 0.3 × second + 0.15 × third (capped at 100): driven by the most
 *  serious reports, so many routine stories cannot add up to a critical level. */
export function domainScore(risks: number[]) {
  const [a = 0, b = 0, c = 0] = [...risks].sort((x, y) => y - x);
  return Math.min(100, Math.round(a + 0.3 * b + 0.15 * c));
}
export function assessDomains(items: IntelItem[]): DomainAssessment[] {
  return domains.map((domain) => {
    const mine = items.filter((i) => i.domain === domain).sort((a, b) => b.risk - a.risk);
    const score = domainScore(mine.map((i) => i.risk));
    return { domain, score, level: riskLevel(score), items: mine.length, top: mine.slice(0, 3) };
  });
}

export interface Recommendation {
  domain: Domain;
  priority: "immediate" | "high" | "routine";
  textAr: string;
  textEn: string;
}
const playbook: Record<Domain, [string, string]> = {
  security: [
    "Verify the reports with the Ministry of Interior and local security directorates; raise readiness in the affected area and avoid publishing unconfirmed details.",
    "التحقق من البلاغات لدى وزارة الداخلية ومديريات الأمن المحلية، ورفع الجاهزية في المنطقة المعنية، وعدم نشر تفاصيل غير مؤكدة.",
  ],
  political: [
    "Brief decision makers on the political development, monitor official statements and watch for knock-on security effects.",
    "إحاطة صناع القرار بالتطور السياسي، ومتابعة البيانات الرسمية، ورصد أي انعكاسات أمنية محتملة.",
  ],
  air: [
    "Confirm airport and airspace status with the Civil Aviation Authority and share NOTAM updates with the operations room.",
    "التأكد من حالة المطارات والأجواء لدى مصلحة الطيران المدني، ومشاركة تحديثات النشرات الملاحية مع غرفة العمليات.",
  ],
  maritime: [
    "Coordinate with the Coast Guard and port authorities; check maritime traffic and search-and-rescue needs.",
    "التنسيق مع خفر السواحل وسلطات الموانئ، ومراجعة الحركة البحرية واحتياجات البحث والإنقاذ.",
  ],
  weather: [
    "Cross-check the meteorological warnings with the National Meteorological Center and the flood outlook on the Climate page; alert municipalities in the affected areas.",
    "مقارنة التحذيرات الجوية مع المركز الوطني للأرصاد الجوية ومع توقعات الفيضانات في صفحة المناخ، وتنبيه البلديات في المناطق المتأثرة.",
  ],
  land: [
    "Check border crossings and main roads with the competent authorities and inform travellers and logistics partners of closures.",
    "مراجعة وضع المنافذ الحدودية والطرق الرئيسية مع الجهات المختصة، وإبلاغ المسافرين وشركاء النقل بأي إغلاق.",
  ],
};
/** Rule-based recommendations: always available, always for human review. */
export function recommend(assessments: DomainAssessment[]): Recommendation[] {
  return assessments
    .filter((a) => a.level !== "low")
    .sort((a, b) => b.score - a.score)
    .map((a) => ({
      domain: a.domain,
      priority: a.level === "critical" ? "immediate" : a.level === "high" ? "high" : "routine",
      textEn: playbook[a.domain][0],
      textAr: playbook[a.domain][1],
    }));
}

/** Items with a known Libyan location become map events of kind "open-source". */
export function itemToEvent(i: IntelItem): MonitoringEvent | null {
  if (!i.place) return null;
  const [en, ar] = domainLabel[i.domain];
  return {
    id: `OSINT-${i.id}`.slice(0, 120),
    title: `${en} report: ${i.summaryEn}`.slice(0, 160),
    titleAr: `خبر ${ar}: ${i.summaryAr}`.slice(0, 160),
    category: "Intelligence",
    kind: "open-source",
    lat: i.place.lat,
    lng: i.place.lng,
    location: i.place.name,
    locationAr: i.place.ar,
    region: identifyRegion(i.place.lat, i.place.lng),
    severity: i.severity,
    source: "Live API Data",
    provider: i.sourceName,
    providerUrl: i.url,
    observedAt: i.publishedAt,
    importedAt: new Date().toISOString(),
    updatedAt: i.publishedAt,
    timestamp: i.publishedAt,
    confidence: `${i.tier} source, ${i.corroboration} outlet(s), classified by ${i.classifiedBy}`,
    radiusKm: 10,
    value: i.risk,
    detail: `Open-source report (${en.toLowerCase()}), not verified by LNIMC. ${i.summaryEn} Reported by ${i.sources.map((s) => s.name).join(", ")}.`,
    detailAr: `خبر من مصادر مفتوحة (${ar})، لم تتحقق منه المنصة. ${i.summaryAr} المصادر: ${i.sources.map((s) => s.name).join("، ")}.`,
  };
}

export interface IntelReport {
  generatedAt: string;
  periodHours: number;
  overall: number;
  assessments: DomainAssessment[];
  recommendations: Recommendation[];
  narrativeAr: string;
  narrativeEn: string;
  narrativeBy: "rules" | "ai";
}
export function ruleNarrative(a: DomainAssessment[], items: IntelItem[]): [string, string] {
  const active = a.filter((x) => x.items > 0).sort((x, y) => y.score - x.score);
  if (!active.length)
    return [
      "No relevant open-source reports were collected in this period.",
      "لم تُجمع أخبار ذات صلة من المصادر المفتوحة خلال هذه الفترة.",
    ];
  const en = active
    .map(
      (x) =>
        `${domainLabel[x.domain][0]}: ${x.items} report(s), risk ${x.score}/100 (${x.level}). Top: ${x.top[0]?.summaryEn ?? ""}`,
    )
    .join("\n");
  const ar = active
    .map(
      (x) =>
        `${domainLabel[x.domain][1]}: ${x.items} خبر، المخاطر ${x.score}/100. الأبرز: ${x.top[0]?.summaryAr ?? ""}`,
    )
    .join("\n");
  const unverified = items.filter((i) => i.corroboration < 2).length;
  return [
    `${en}\n${unverified} of ${items.length} reports come from a single source and need verification.`,
    `${ar}\n${unverified} من ${items.length} خبراً من مصدر واحد فقط وتحتاج إلى تحقق.`,
  ];
}

const levelAr: Record<RiskLevel, string> = {
  low: "منخفض",
  medium: "متوسط",
  high: "مرتفع",
  critical: "حرج",
};
const priorityAr: Record<Recommendation["priority"], string> = {
  immediate: "فوري",
  high: "عالٍ",
  routine: "اعتيادي",
};

/** A readable Markdown report (Arabic or English) for download or sharing. */
export function reportMarkdown(report: IntelReport, items: IntelItem[], lang: "ar" | "en") {
  const ar = lang === "ar";
  const date = report.generatedAt.slice(0, 16).replace("T", " ") + " UTC";
  const lines: string[] = [
    ar
      ? "# تقرير الاستخبارات من المصادر المفتوحة — ليبيا"
      : "# Open-source intelligence report — Libya",
    "",
    ar
      ? `صدر: ${date} · الفترة: آخر ${report.periodHours} ساعة · المخاطر العامة: ${report.overall}/100`
      : `Issued: ${date} · Period: last ${report.periodHours} hours · Overall risk: ${report.overall}/100`,
    "",
    ar
      ? "> مصادر مفتوحة غير مؤكدة. كل توصية تحتاج إلى مراجعة بشرية وتحقق من جهة رسمية قبل أي إجراء."
      : "> Unverified open sources. Every recommendation needs human review and official confirmation before any action.",
    "",
    ar ? "## تقييم المخاطر حسب المجال" : "## Risk by domain",
    "",
    ar ? "| المجال | المخاطر | المستوى | عدد الأخبار |" : "| Domain | Risk | Level | Reports |",
    "|---|---|---|---|",
    ...report.assessments.map(
      (a) =>
        `| ${domainLabel[a.domain][ar ? 1 : 0]} | ${a.score}/100 | ${ar ? levelAr[a.level] : a.level} | ${a.items} |`,
    ),
    "",
    ar ? "## الملخص" : "## Summary",
    "",
    ar ? report.narrativeAr : report.narrativeEn,
    "",
    ar ? "## التوصيات" : "## Recommendations",
    "",
    ...(report.recommendations.length
      ? report.recommendations.map(
          (r) =>
            `- **${domainLabel[r.domain][ar ? 1 : 0]} (${ar ? priorityAr[r.priority] : r.priority})**: ${ar ? r.textAr : r.textEn}`,
        )
      : [
          ar
            ? "- لا توجد توصيات: كل المجالات منخفضة المخاطر."
            : "- None: all domains are low risk.",
        ]),
    "",
    ar ? "## أبرز الأخبار" : "## Key reports",
    "",
    ...items
      .slice(0, 30)
      .map(
        (i) =>
          `- [${domainLabel[i.domain][ar ? 1 : 0]} · ${i.risk.toFixed(0)}] ${ar ? i.summaryAr : i.summaryEn} — ${i.sources
            .map((s) => `[${s.name}](${s.url})`)
            .join("، ")}`,
      ),
    "",
  ];
  return lines.join("\n");
}
