import Papa from "papaparse";
import { z } from "zod";
import { isInLibya, identifyRegion, type MonitoringEvent } from "./monitoring";
const schema = z.object({
  id: z.string().min(1).max(80),
  title: z.string().min(1).max(200),
  lat: z.coerce.number().finite(),
  lng: z.coerce.number().finite(),
  location: z.string().min(1).max(100),
  severity: z.enum(["High", "Medium", "Low"]),
  timestamp: z.string().refine((s) => Number.isFinite(Date.parse(s)), "Invalid timestamp"),
  detail: z.string().max(2000).default("Authorized imported security event."),
  titleAr: z.string().max(200).optional(),
  locationAr: z.string().max(100).optional(),
  detailAr: z.string().max(2000).optional(),
});
export function parseSecurityImport(
  text: string,
  filename: string,
  authorized: boolean,
): MonitoringEvent[] {
  if (!authorized)
    throw new Error("Confirm that you are authorized to import these security logs.");
  let rows: unknown;
  if (filename.toLowerCase().endsWith(".json")) rows = JSON.parse(text);
  else {
    const parsed = Papa.parse(text, { header: true, skipEmptyLines: true });
    if (parsed.errors.length) throw new Error("Invalid CSV format.");
    rows = parsed.data;
  }
  if (!Array.isArray(rows) || rows.length === 0 || rows.length > 1000)
    throw new Error("Import must contain 1–1,000 event rows.");
  const seen = new Set<string>();
  return rows.map((row) => {
    const e = schema.parse(row);
    if (!isInLibya(e.lat, e.lng)) throw new Error(`Event ${e.id} is outside Libya.`);
    if (seen.has(e.id)) throw new Error(`Duplicate event ID: ${e.id}`);
    seen.add(e.id);
    return {
      ...e,
      titleAr: e.titleAr ?? e.title,
      locationAr: e.locationAr ?? e.location,
      detailAr: e.detailAr ?? e.detail,
      category: "Cybersecurity",
      source: "Connected Security Data",
      region: identifyRegion(e.lat, e.lng),
    };
  });
}
export function downloadReport(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
