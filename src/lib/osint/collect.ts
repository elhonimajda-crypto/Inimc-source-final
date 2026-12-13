// Open-source collection: public Facebook pages (official Meta Graph API only) and news RSS feeds.
// Nothing is scraped. Only pages and feeds an administrator lists are read; no profiles, comments
// or reactions of private people are collected.
export type SourceTier = "official" | "press" | "social";
export interface OsintSource {
  kind: "facebook" | "rss";
  /** Facebook page username or numeric id, or the RSS feed URL. */
  ref: string;
  name: string;
  tier: SourceTier;
}
export interface RawItem {
  id: string;
  source: OsintSource;
  /** Outlet shown inside an aggregated feed (e.g. "بوابة الوسط"), when different from the source. */
  outlet?: string;
  url: string;
  text: string;
  publishedAt: string;
}

const enc = encodeURIComponent;
/** Google News search feeds per domain (Arabic, last 2 days). Replace with outlets' own feeds or a
 *  licensed news API for production: Google's feed terms allow personal, non-commercial use. */
const googleNews = (q: string) =>
  `https://news.google.com/rss/search?q=${enc(`${q} when:2d`)}&hl=ar&gl=EG&ceid=EG:ar`;
export const defaultFeeds: OsintSource[] = [
  {
    kind: "rss",
    ref: googleNews("ليبيا أمن OR اشتباكات OR مسلحة"),
    name: "أخبار ليبيا الأمنية",
    tier: "press",
  },
  {
    kind: "rss",
    ref: googleNews("ليبيا حكومة OR البرلمان OR المجلس الرئاسي"),
    name: "أخبار ليبيا السياسية",
    tier: "press",
  },
  {
    kind: "rss",
    ref: googleNews("ليبيا مطار OR طيران OR الأجواء"),
    name: "أخبار ليبيا الجوية",
    tier: "press",
  },
  {
    kind: "rss",
    ref: googleNews("ليبيا ميناء OR خفر السواحل OR البحر"),
    name: "أخبار ليبيا البحرية",
    tier: "press",
  },
  {
    kind: "rss",
    ref: googleNews("ليبيا معبر OR الحدود OR الطريق الساحلي"),
    name: "أخبار ليبيا البرية",
    tier: "press",
  },
];

/** Reads extra sources from settings: "name|ref|tier" separated by commas or new lines. */
export function parseSourceList(
  kind: OsintSource["kind"],
  value: string | undefined,
): OsintSource[] {
  return (value ?? "")
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((entry) => {
      const [a, b, c] = entry.split("|").map((x) => x.trim());
      const ref = b || a || "";
      const tier: SourceTier =
        c === "official" || c === "social" ? c : kind === "facebook" ? "social" : "press";
      return { kind, ref, name: b ? a || ref : ref, tier };
    })
    .filter((s) => s.ref);
}

const entities: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};
export function decode(s: string) {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e: string) =>
      e[0] === "#"
        ? String.fromCodePoint(
            parseInt(e.slice(1).replace(/^x/i, ""), e[1]?.toLowerCase() === "x" ? 16 : 10),
          )
        : (entities[e] ?? m),
    )
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
const tag = (xml: string, name: string) =>
  decode(xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, "i"))?.[1] ?? "");

export function parseRss(xml: string, source: OsintSource): RawItem[] {
  const out: RawItem[] = [];
  for (const m of xml.matchAll(/<item\b[\s\S]*?<\/item>/gi)) {
    const block = m[0];
    const outlet = tag(block, "source");
    let title = tag(block, "title");
    if (outlet && title.endsWith(` - ${outlet}`)) title = title.slice(0, -outlet.length - 3);
    const url = tag(block, "link");
    const date = Date.parse(tag(block, "pubDate"));
    if (!title || !url || Number.isNaN(date)) continue;
    out.push({
      id: `rss-${tag(block, "guid") || url}`.slice(0, 200),
      source,
      ...(outlet ? { outlet } : {}),
      url,
      text: title,
      publishedAt: new Date(date).toISOString(),
    });
  }
  return out;
}

export async function fetchFeed(source: OsintSource, fetcher = fetch): Promise<RawItem[]> {
  const res = await fetcher(source.ref, {
    signal: AbortSignal.timeout(20_000),
    headers: { "User-Agent": "LNIMC-monitor/1.0", Accept: "application/rss+xml, application/xml" },
    redirect: "follow",
  });
  if (!res.ok) throw new Error(`${source.name}: HTTP ${res.status}`);
  return parseRss(await res.text(), source);
}

/** Public posts of one page through the Graph API. Needs a token from a Meta app with the
 *  "Page Public Content Access" feature approved, or a page token for pages you manage. */
export async function fetchFacebookPage(
  source: OsintSource,
  token: string,
  fetcher = fetch,
): Promise<RawItem[]> {
  const url = `https://graph.facebook.com/v21.0/${enc(source.ref)}/posts?fields=id,message,created_time,permalink_url&limit=20`;
  // Token in a header, not the URL, so it never appears in logs.
  const res = await fetcher(url, {
    signal: AbortSignal.timeout(20_000),
    headers: { Authorization: `Bearer ${token}` },
  });
  const body = (await res.json()) as {
    data?: { id: string; message?: string; created_time: string; permalink_url?: string }[];
    error?: { message?: string; code?: number };
  };
  if (!res.ok || body.error)
    throw new Error(
      `${source.name}: Facebook ${body.error?.code ?? res.status} ${body.error?.message ?? ""}`.trim(),
    );
  return (body.data ?? [])
    .filter((p) => p.message && p.message.trim().length > 15)
    .map((p) => ({
      id: `fb-${p.id}`,
      source,
      url: p.permalink_url ?? `https://www.facebook.com/${p.id}`,
      text: p.message!.replace(/\s+/g, " ").slice(0, 1200),
      publishedAt: new Date(p.created_time).toISOString(),
    }));
}

// ---------- grouping the same story from several sources ----------
export function normalizeArabic(s: string) {
  return s
    .toLowerCase()
    .replace(/[ً-ْـ]/g, "") // diacritics, tatweel
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[^\p{L}\p{N}\s]/gu, " ");
}
const stop = new Set([
  "في",
  "من",
  "علي",
  "الي",
  "عن",
  "مع",
  "بعد",
  "قبل",
  "ان",
  "the",
  "and",
  "for",
  "with",
  "ليبيا",
  "libya",
]);
export const tokens = (s: string) =>
  new Set(
    normalizeArabic(s)
      .split(/\s+/)
      .filter((w) => w.length > 2 && !stop.has(w)),
  );
export function similarity(a: Set<string>, b: Set<string>) {
  let inter = 0;
  for (const w of a) if (b.has(w)) inter++;
  return inter / Math.max(1, a.size + b.size - inter);
}

export interface Story {
  id: string;
  lead: RawItem;
  items: RawItem[];
  /** Number of distinct outlets/pages reporting it. */
  corroboration: number;
}
export function groupStories(items: RawItem[], threshold = 0.45): Story[] {
  const sorted = [...items].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  const seen = new Set<string>();
  const stories: { lead: RawItem; items: RawItem[]; words: Set<string> }[] = [];
  for (const item of sorted) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    const words = tokens(item.text);
    const match = stories.find((s) => similarity(s.words, words) >= threshold);
    if (match) match.items.push(item);
    else stories.push({ lead: item, items: [item], words });
  }
  return stories.map((s) => ({
    id: s.lead.id,
    lead: s.lead,
    items: s.items,
    corroboration: new Set(s.items.map((i) => i.outlet ?? i.source.name)).size,
  }));
}
