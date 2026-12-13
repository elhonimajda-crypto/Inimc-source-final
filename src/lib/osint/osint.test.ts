import { describe, expect, it } from "vitest";
import { groupStories, parseRss, parseSourceList, type OsintSource, type RawItem } from "./collect";
import {
  assessDomains,
  classifyByRules,
  domainScore,
  itemRisk,
  itemToEvent,
  recommend,
  reportMarkdown,
  riskLevel,
  storyToItem,
} from "./analyze";
import { runIntelligenceCycle } from "./intelligence.functions";

const now = Date.parse("2026-12-13T12:00:00Z");
const rssSource: OsintSource = { kind: "rss", ref: "https://feed", name: "Feed", tier: "press" };
const rss = (items: [string, string, string][]) =>
  `<?xml version="1.0"?><rss><channel>${items
    .map(
      ([title, outlet, date], i) =>
        `<item><title>${title} - ${outlet}</title><link>https://n/${i}</link><guid>g${i}</guid><pubDate>${date}</pubDate><source url="https://o">${outlet}</source></item>`,
    )
    .join("")}</channel></rss>`;
const raw = (text: string, outlet: string, id = text): RawItem => ({
  id,
  source: rssSource,
  outlet,
  url: `https://n/${id}`,
  text,
  publishedAt: new Date(now - 3_600_000).toISOString(),
});

describe("collection", () => {
  it("parses source lists with names and tiers", () => {
    expect(parseSourceList("facebook", "Ministry|LibyaMOI|official, somepage")).toEqual([
      { kind: "facebook", ref: "LibyaMOI", name: "Ministry", tier: "official" },
      { kind: "facebook", ref: "somepage", name: "somepage", tier: "social" },
    ]);
    expect(parseSourceList("rss", undefined)).toEqual([]);
  });
  it("parses RSS and strips the outlet from the title", () => {
    const items = parseRss(
      rss([["اشتباكات في طرابلس &amp; إغلاق طرق", "الوسط", "Sun, 13 Dec 2026 10:00:00 GMT"]]),
      rssSource,
    );
    expect(items).toHaveLength(1);
    expect(items[0]!.text).toBe("اشتباكات في طرابلس & إغلاق طرق");
    expect(items[0]!.outlet).toBe("الوسط");
    expect(items[0]!.publishedAt).toBe("2026-12-13T10:00:00.000Z");
  });
  it("groups the same story from several outlets", () => {
    const stories = groupStories([
      raw("اشتباكات مسلحة في طرابلس الليلة", "A", "1"),
      raw("اشتباكات مسلحة في طرابلس", "B", "2"),
      raw("أمطار غزيرة على بنغازي", "C", "3"),
    ]);
    expect(stories).toHaveLength(2);
    expect(stories.find((s) => s.items.length === 2)?.corroboration).toBe(2);
  });
});

describe("analysis", () => {
  it("classifies by domain with whole-word matching", () => {
    expect(classifyByRules("اشتباكات مسلحة في طرابلس")?.domain).toBe("security");
    expect(classifyByRules("أمطار غزيرة وسيول على الشمال الشرقي")?.domain).toBe("weather");
    expect(classifyByRules("إغلاق مطار معيتيقة أمام الرحلات")?.domain).toBe("air");
    expect(classifyByRules("مباراة كرة القدم انتهت بالتعادل")).toBeNull();
  });
  it("weights risk by severity, credibility, corroboration and age", () => {
    const fresh = new Date(now).toISOString();
    expect(itemRisk("High", "official", 1, fresh, now)).toBe(72);
    expect(itemRisk("High", "social", 1, fresh, now)).toBe(40);
    expect(itemRisk("High", "press", 3, fresh, now)).toBeCloseTo(72, 0);
    expect(
      itemRisk("High", "official", 1, new Date(now - 48 * 3_600_000).toISOString(), now),
    ).toBeLessThan(27);
  });
  it("does not let many routine reports add up to critical", () => {
    expect(domainScore(Array(20).fill(14))).toBe(20);
    expect(domainScore([80, 60, 40])).toBe(100);
    expect(riskLevel(70)).toBe("critical");
    expect(riskLevel(44)).toBe("medium");
  });
  it("builds assessments, recommendations, map events and a report", () => {
    const [story] = groupStories([raw("اشتباكات مسلحة عنيفة في طرابلس", "الوسط")]);
    const item = storyToItem(story!, { domain: "security", severity: "High" }, "rules", now);
    expect(item.place?.name).toBe("Tripoli");
    const a = assessDomains([item]);
    expect(a.find((x) => x.domain === "security")!.score).toBeGreaterThan(45);
    const recs = recommend(a);
    expect(recs[0]?.domain).toBe("security");
    const event = itemToEvent(item)!;
    expect(event.category).toBe("Intelligence");
    expect(event.kind).toBe("open-source");
    const md = reportMarkdown(
      {
        generatedAt: new Date(now).toISOString(),
        periodHours: 48,
        overall: 50,
        assessments: a,
        recommendations: recs,
        narrativeAr: "ملخص",
        narrativeEn: "Summary",
        narrativeBy: "rules",
      },
      [item],
      "ar",
    );
    expect(md).toContain("| أمني | 55/100 |");
    expect(md).toContain("https://n/");
  });
});

describe("intelligence cycle", () => {
  it("collects, classifies and reports, without Facebook or AI", async () => {
    const fetcher = (async () =>
      new Response(
        rss([
          ["اشتباكات مسلحة في الزاوية", "الوسط", "Sun, 13 Dec 2026 09:00:00 GMT"],
          ["أخبار قديمة عن اشتباكات", "الوسط", "Sun, 01 Nov 2026 09:00:00 GMT"],
        ]),
      )) as typeof fetch;
    const r = await runIntelligenceCycle({}, fetcher, now);
    expect(r.sources.find((s) => s.id === "osint-news")?.status).toBe("Connected");
    expect(r.sources.find((s) => s.id === "osint-facebook")?.status).toBe("Disconnected");
    expect(r.items).toHaveLength(1);
    expect(r.items[0]!.domain).toBe("security");
    expect(r.report.narrativeBy).toBe("rules");
    expect(r.aiUsed).toBe(false);
  });
  it("reads public Facebook pages with the token in a header and reports page errors", async () => {
    const calls: { url: string; auth: string | null }[] = [];
    const fetcher = (async (url: string, init?: RequestInit) => {
      if (!url.includes("graph.facebook.com")) return new Response("<rss></rss>");
      calls.push({ url, auth: new Headers(init?.headers).get("Authorization") });
      if (url.includes("badpage"))
        return Response.json({ error: { code: 10, message: "No permission" } }, { status: 403 });
      return Response.json({
        data: [
          {
            id: "1_2",
            message: "إغلاق ميناء مصراتة بسبب سوء الأحوال البحرية",
            created_time: "2026-12-13T08:00:00+0000",
            permalink_url: "https://www.facebook.com/p/1",
          },
        ],
      });
    }) as typeof fetch;
    const r = await runIntelligenceCycle(
      { metaToken: "secret", facebookPages: "Port|portpage|official,badpage" },
      fetcher,
      now,
    );
    expect(calls.every((c) => !c.url.includes("secret") && c.auth === "Bearer secret")).toBe(true);
    const fb = r.sources.find((s) => s.id === "osint-facebook")!;
    expect(fb.status).toBe("Delayed");
    expect(fb.message).toContain("No permission");
    expect(r.items[0]?.domain).toBe("maritime");
    expect(r.items[0]?.tier).toBe("official");
  });
});
