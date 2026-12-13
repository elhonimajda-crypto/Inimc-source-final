import booleanPointInPolygon from "@turf/boolean-point-in-polygon";
import boundary from "@/assets/libya.geo.json";
import type { Polygon } from "geojson";
export type Language = "en" | "ar";
export type Region = "Western" | "Eastern" | "Southern";
export type Category = "Cybersecurity" | "Weather" | "Wildfire" | "Disaster" | "Intelligence";
export type SourceStatus =
  "Simulated Data" | "Live API Data" | "Connected Security Data" | "Field Report";
export interface MonitoringEvent {
  id: string;
  title: string;
  titleAr: string;
  category: Category;
  lat: number;
  lng: number;
  location: string;
  locationAr: string;
  region: Region;
  severity: "High" | "Medium" | "Low";
  source: SourceStatus;
  detail: string;
  detailAr: string;
  timestamp: string;
  value?: number;
  /** What kind of information this is; kept separate so a forecast is never shown as an observation. */
  kind?: EventKind;
  /** Name of the upstream provider, e.g. "NASA FIRMS (VIIRS S-NPP)". */
  provider?: string;
  /** Link to the provider's own record of this event. */
  providerUrl?: string;
  /** When the provider observed or issued it (ISO). `timestamp` mirrors this. */
  observedAt?: string;
  /** When LNIMC imported it (ISO). */
  importedAt?: string;
  /** Last time the provider updated it (ISO). */
  updatedAt?: string;
  /** Provider's own confidence wording, e.g. "nominal" or "high". */
  confidence?: string;
  /** Radius of the affected or at-risk area, for shading on the map. */
  radiusKm?: number;
  /** Validity window end for forecasts and warnings (ISO). */
  validUntil?: string;
}
export type EventKind =
  | "observed"
  | "official-warning"
  | "forecast"
  | "simulated"
  | "field-report"
  | "security"
  | "open-source";
export const kindLabel: Record<EventKind, [string, string]> = {
  observed: ["Observed by satellite or sensor", "مرصود فعلياً بالأقمار الصناعية أو الحساسات"],
  "official-warning": ["Official warning", "تحذير رسمي"],
  forecast: ["Model forecast (probabilistic)", "توقع نموذجي احتمالي"],
  simulated: ["Simulated demo data", "بيانات محاكاة تجريبية"],
  "field-report": ["Field report, unverified", "بلاغ ميداني غير مؤكد"],
  security: ["Security event", "حدث أمني"],
  "open-source": ["Open-source news, unverified", "خبر من مصادر مفتوحة، غير مؤكد"],
};
export function eventKind(e: MonitoringEvent): EventKind {
  if (e.kind) return e.kind;
  if (e.source === "Simulated Data") return "simulated";
  if (e.source === "Field Report") return "field-report";
  if (e.source === "Connected Security Data") return "security";
  return "observed";
}
export interface AgentOutput {
  agent: string;
  eventId: string;
  score: number;
  confidence: number;
  verified: boolean;
  findings: string[];
  recommendation?: string;
}
export interface Analysis {
  event: MonitoringEvent;
  outputs: AgentOutput[];
  score: number;
  recommendation: string;
  confidence: number;
  verified: boolean;
}
export interface AuditEntry {
  id: string;
  time: string;
  agent: string;
  eventId: string;
  action: string;
  status: "success" | "error" | "duplicate";
}
export const libyaGeometry = boundary.features[0]?.geometry as Polygon;
export function isInLibya(lat: number, lng: number) {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Boolean(libyaGeometry) &&
    booleanPointInPolygon([lng, lat], libyaGeometry)
  );
}
export function identifyRegion(lat: number, lng: number): Region {
  return lat < 29 ? "Southern" : lng < 16 ? "Western" : "Eastern";
}
export const sampleEvents: MonitoringEvent[] = [
  {
    id: "DEMO-001",
    title: "Unusual authentication activity",
    titleAr: "نشاط مصادقة غير معتاد",
    category: "Cybersecurity",
    lat: 32.8872,
    lng: 13.1913,
    location: "Tripoli",
    locationAr: "طرابلس",
    region: "Western",
    severity: "High",
    source: "Simulated Data",
    detail:
      "Demonstration: repeated failed sign-in attempts detected in a sample security log. No real network is connected.",
    detailAr: "محاكاة: محاولات تسجيل دخول فاشلة متكررة في سجل تجريبي. لا توجد شبكة حقيقية متصلة.",
    timestamp: "2026-11-29T14:32:00Z",
  },
  {
    id: "DEMO-002",
    title: "Elevated wildfire risk",
    titleAr: "ارتفاع خطر حرائق الغابات",
    category: "Wildfire",
    lat: 32.76,
    lng: 21.74,
    location: "Al Jabal Al Akhdar",
    locationAr: "الجبل الأخضر",
    region: "Eastern",
    severity: "High",
    source: "Simulated Data",
    detail: "Demonstration of a potential thermal anomaly. Not a confirmed NASA FIRMS detection.",
    detailAr: "محاكاة لشذوذ حراري محتمل. ليست رصداً مؤكداً من ناسا.",
    timestamp: "2026-11-29T14:24:00Z",
  },
  {
    id: "DEMO-003",
    title: "High temperature advisory",
    titleAr: "تنبيه ارتفاع درجات الحرارة",
    category: "Weather",
    lat: 27.0377,
    lng: 14.4283,
    location: "Sabha",
    locationAr: "سبها",
    region: "Southern",
    severity: "Medium",
    source: "Simulated Data",
    detail:
      "Sample forecast indicates above-average daytime temperatures. Verify against current weather observations.",
    detailAr: "تشير التوقعات التجريبية إلى درجات حرارة مرتفعة. تحقق من الأرصاد الحالية.",
    timestamp: "2026-11-29T14:18:00Z",
    value: 38,
  },
  {
    id: "DEMO-004",
    title: "Suspicious network traffic",
    titleAr: "حركة شبكة مشبوهة",
    category: "Cybersecurity",
    lat: 32.1194,
    lng: 20.0868,
    location: "Benghazi",
    locationAr: "بنغازي",
    region: "Eastern",
    severity: "Medium",
    source: "Simulated Data",
    detail:
      "Sample traffic pattern exceeds a demonstration baseline; requires authorized log verification.",
    detailAr: "يتجاوز نمط حركة المرور خط الأساس التجريبي؛ يتطلب التحقق من السجلات المعتمدة.",
    timestamp: "2026-11-29T14:10:00Z",
  },
  {
    id: "DEMO-005",
    title: "Coastal wind advisory",
    titleAr: "تنبيه رياح ساحلية",
    category: "Weather",
    lat: 32.3754,
    lng: 15.0925,
    location: "Misrata",
    locationAr: "مصراتة",
    region: "Western",
    severity: "Medium",
    source: "Simulated Data",
    detail:
      "Simulated forecast of strong coastal winds. Check official marine advisories before taking action.",
    detailAr: "توقع تجريبي لرياح ساحلية قوية. تحقق من التنبيهات البحرية الرسمية.",
    timestamp: "2026-11-29T13:54:00Z",
  },
  {
    id: "DEMO-006",
    title: "Routine security baseline",
    titleAr: "خط أساس أمني اعتيادي",
    category: "Cybersecurity",
    lat: 32.06,
    lng: 23.96,
    location: "Tobruk",
    locationAr: "طبرق",
    region: "Eastern",
    severity: "Low",
    source: "Simulated Data",
    detail: "Sample security indicators remain within the demonstration baseline.",
    detailAr: "المؤشرات الأمنية التجريبية ضمن خط الأساس.",
    timestamp: "2026-11-29T13:42:00Z",
  },
  {
    id: "DEMO-007",
    title: "Dust and visibility advisory",
    titleAr: "تنبيه غبار وضعف الرؤية",
    category: "Weather",
    lat: 24.2,
    lng: 23.3,
    location: "Al Kufrah",
    locationAr: "الكفرة",
    region: "Southern",
    severity: "Low",
    source: "Simulated Data",
    detail: "Demonstration of reduced visibility associated with windblown dust.",
    detailAr: "محاكاة لانخفاض الرؤية بسبب الغبار المحمول بالرياح.",
    timestamp: "2026-11-29T13:30:00Z",
  },
  {
    id: "DEMO-008",
    title: "Flood preparedness review",
    titleAr: "مراجعة الاستعداد للفيضانات",
    category: "Disaster",
    lat: 32.74,
    lng: 22.63,
    location: "Derna",
    locationAr: "درنة",
    region: "Eastern",
    severity: "Low",
    source: "Simulated Data",
    detail: "Preparedness scenario only; no active flood or GDACS alert is reported.",
    detailAr: "سيناريو استعداد فقط؛ لا يتم الإبلاغ عن فيضان نشط أو تنبيه من GDACS.",
    timestamp: "2026-11-29T13:12:00Z",
  },
];
export const categoryArabic: Record<Category, string> = {
  Cybersecurity: "الأمن السيبراني",
  Weather: "الطقس",
  Wildfire: "حرائق الغابات",
  Disaster: "الكوارث",
  Intelligence: "الاستخبارات المفتوحة",
};
export const regionArabic: Record<Region, string> = {
  Western: "الغربية",
  Eastern: "الشرقية",
  Southern: "الجنوبية",
};
export const severityArabic = { High: "مرتفع", Medium: "متوسط", Low: "منخفض" };
export const sourceArabic = {
  "Simulated Data": "بيانات محاكاة",
  "Live API Data": "بيانات مباشرة",
  "Connected Security Data": "بيانات أمنية متصلة",
  "Field Report": "بلاغ ميداني",
};
