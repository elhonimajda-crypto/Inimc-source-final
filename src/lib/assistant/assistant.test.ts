import { afterEach, describe, expect, it, vi } from "vitest";
import { isInLibya, sampleEvents } from "@/lib/monitoring";
import { libyanPlaces } from "./places";
import { buildSnapshot, proposalSchema, proposalToEvent, type EventProposal } from "./shared";
import { runAssistant } from "./assistant.functions";

const proposal: EventProposal = {
  category: "Wildfire",
  severity: "High",
  location: "Derna",
  title: "Brush fire near the road",
  titleAr: "حريق أعشاب قرب الطريق",
  detail: "Smoke and open flames visible in a field photo.",
  detailAr: "دخان ولهب ظاهر في صورة ميدانية.",
};
const baseInput = {
  language: "ar" as const,
  page: "/",
  snapshot: "Events: none",
  history: [],
  message: "ما الوضع في طرابلس؟",
};

afterEach(() => vi.unstubAllGlobals());

describe("voice assistant", () => {
  it("only offers places inside the Libya boundary", () => {
    for (const p of libyanPlaces) expect(isInLibya(p.lat, p.lng), p.name).toBe(true);
  });

  it("turns an approved proposal into an unverified field report", () => {
    const event = proposalToEvent(proposal, new Date("2026-12-07T10:00:00Z"));
    expect(event.source).toBe("Field Report");
    expect(event.region).toBe("Eastern");
    expect(event.locationAr).toBe("درنة");
    expect(event.detail).toMatch(/Unverified/);
    expect(isInLibya(event.lat, event.lng)).toBe(true);
  });

  it("rejects proposals for places outside the list", () => {
    expect(proposalSchema.safeParse({ ...proposal, location: "Cairo" }).success).toBe(false);
  });

  it("describes the dashboard for the model", () => {
    const text = buildSnapshot({
      events: sampleEvents,
      analyses: [],
      audit: [],
      approved: new Set(),
      weatherStatus: "unavailable",
      selected: null,
    });
    expect(text).toContain("DEMO-001");
    expect(text).toContain("Simulated Data");
  });

  it("says AI is not enabled when the project has no key", async () => {
    expect(await runAssistant(baseInput, undefined, "t1")).toEqual({
      ok: false,
      error: "not_enabled",
    });
  });

  it("returns the spoken reply and a validated proposal from the gateway", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: "أرى حريقاً قرب درنة.",
                tool_calls: [
                  { function: { name: "propose_event", arguments: JSON.stringify(proposal) } },
                ],
              },
            },
          ],
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    const result = await runAssistant({ ...baseInput, image: "aGVsbG8=" }, "key", "t2");
    expect(result).toEqual({ ok: true, reply: "أرى حريقاً قرب درنة.", proposal });
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit & { headers: Record<string, string> };
    const body = JSON.parse(String(init.body));
    expect(body.messages.at(-1).content[1].image_url.url).toBe("data:image/jpeg;base64,aGVsbG8=");
    expect(init.headers["Authorization"]).toBe("Bearer key");
  });

  it("maps out-of-credit responses", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("", { status: 402 })));
    expect(await runAssistant(baseInput, "key", "t3")).toEqual({ ok: false, error: "credits" });
  });
});
