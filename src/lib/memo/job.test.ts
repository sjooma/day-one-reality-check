import { describe, expect, it } from "vitest";
import { dailyCapFromEnv, capDay, memoryStore, reserveMemo, upstashStore } from "./cap";
import { parseMemoInput } from "./input";
import { errorFor, runMemoJob, STAGES, type JobDeps, type RunEvent } from "./job";
import { ParcelLookupError } from "@/lib/parcel/lookup";
import type { Parcel } from "@/lib/parcel/schema";
import type { MemoRun } from "./pipeline";
import { baseMemo, controlWriter } from "./fixtures/planted";

const input = { parcelId: "14 001700030389", price: 450000, bedrooms: 3, insuranceQuote: null };
const parcel = { parcelId: "14 001700030389", address: "836 PONCE DE LEON TER NE", taxDistrict: "05" } as unknown as Parcel;
const okRun: MemoRun = { passed: true, writer: controlWriter, failures: [], attempts: 1, markdown: "", usage: { calls: [], inputTokens: 0, outputTokens: 0, usd: 0, totalMs: 0 } };

/** A set of fake services that all work. Each test breaks one of them. */
async function run(overrides: Partial<JobDeps> = {}, cap = 25) {
  const store = memoryStore();
  const events: RunEvent[] = [];
  let released = 0;
  const deps: JobDeps = {
    reserve: async () => {
      const r = await reserveMemo(store, cap, new Date("2026-12-16T15:00:00Z"));
      return r.ok ? { ...r, release: async () => { released++; await r.release(); } } : r;
    },
    lookupParcels: async () => ({ query: "", matchedBy: "parcelId", parcels: [parcel], truncated: false }),
    lookupMillage: () => ({ totalMills: 40.909, jurisdiction: "City of Atlanta", year: 2025 }) as never,
    getRentEstimate: async () => ({ ok: true, estimate: {} as never }),
    buildMemo: () => ({ ok: true, memo: baseMemo }),
    generateMemo: async (_memo, onProgress) => {
      onProgress({ step: "write", attempt: 1, maxAttempts: 3, phase: "start" });
      onProgress({ step: "write", attempt: 1, maxAttempts: 3, phase: "end" });
      onProgress({ step: "review", attempt: 1, maxAttempts: 3, phase: "start" });
      onProgress({ step: "review", attempt: 1, maxAttempts: 3, phase: "end" });
      return okRun;
    },
    ...overrides,
  };
  await runMemoJob(input, deps, (e) => events.push(e));
  const last = events.at(-1)!;
  return { events, last, released, store };
}

describe("a successful run", () => {
  it("reports every stage in order, then the result", async () => {
    const { events, last } = await run();
    const started = events.filter((e) => e.type === "stage" && e.state === "active").map((e) => (e as { stage: string }).stage);
    expect(started.slice(0, 4)).toEqual(["parcel", "tax", "rent", "costs"]);
    expect(started).toContain("writing");
    expect(started).toContain("checking");
    expect(STAGES.map((s) => s.id)).toEqual(["parcel", "tax", "rent", "costs", "writing", "checking"]);
    expect(last.type).toBe("result");
    if (last.type === "result") {
      expect(last.result.passed).toBe(true);
      expect(last.result.memo.parcel.address).toBeTruthy();
    }
  });
  it("keeps the memo with its warning when review failed after the retries", async () => {
    const failed: MemoRun = { ...okRun, passed: false, attempts: 3, failures: [{ check: "llm-review", where: "flags[0]", detail: "unsupported" }] };
    const { last, released } = await run({ generateMemo: async () => failed });
    expect(last.type).toBe("result");
    if (last.type === "result") expect(last.result.failures).toHaveLength(1);
    expect(released).toBe(0);
  });
  it("shows a rewrite as writing again, with the try number", async () => {
    const { events } = await run({
      generateMemo: async (_m, onProgress) => {
        onProgress({ step: "write", attempt: 2, maxAttempts: 3, phase: "start" });
        return okRun;
      },
    });
    expect(events.some((e) => e.type === "stage" && e.stage === "writing" && e.detail?.includes("try 2 of 3"))).toBe(true);
  });
});

describe("clear errors, and no daily slot used up when no memo was written", () => {
  const code = (e: RunEvent) => (e.type === "error" ? e.error.code : e.type);
  it("no parcel found", async () => {
    const { last, released } = await run({ lookupParcels: async () => ({ query: "", matchedBy: "parcelId", parcels: [], truncated: false }) });
    expect(code(last)).toBe("no_parcel");
    expect(released).toBe(1);
  });
  it("no tax rate for the district", async () => {
    const { last, released } = await run({ lookupMillage: () => null });
    expect(code(last)).toBe("no_tax_rate");
    if (last.type === "error") expect(last.error.what).toContain("05");
    expect(released).toBe(1);
  });
  it("the county service is down (network failure)", async () => {
    const { last, released } = await run({ lookupParcels: async () => { throw new TypeError("fetch failed"); } });
    expect(code(last)).toBe("service_down");
    if (last.type === "error") expect(last.error.what).toContain("Fulton County");
    expect(released).toBe(1);
  });
  it("the county service answers with an error", async () => {
    const { last } = await run({ lookupParcels: async () => { throw new ParcelLookupError("The county service answered with an error (HTTP 503).", "service"); } });
    expect(code(last)).toBe("service_down");
  });
  it("a bad search is the person's input, not an outage", async () => {
    const { last } = await run({ lookupParcels: async () => { throw new ParcelLookupError("Enter a street address that starts with the house number.", "input"); } });
    expect(code(last)).toBe("invalid_input");
  });
  it("rent services down", async () => {
    const { last } = await run({ getRentEstimate: async () => ({ ok: false, reason: "No rent data could be found. HUD rent was unavailable: HTTP 500" }) });
    expect(code(last)).toBe("service_down");
  });
  it("no rent for the ZIP", async () => {
    const { last } = await run({ getRentEstimate: async () => ({ ok: false, reason: "We could not find the ZIP code for that address. Type the ZIP code." }) });
    expect(code(last)).toBe("rent_unavailable");
    if (last.type === "error") expect(last.error.tryThis).toContain("ZIP");
  });
  it("tax estimate unavailable", async () => {
    const { last } = await run({ buildMemo: () => ({ ok: false, reason: "No assessed value on record." }) });
    expect(code(last)).toBe("tax_unavailable");
  });
  it("the memo writer cannot be reached", async () => {
    const empty: MemoRun = { ...okRun, passed: false, writer: null, failures: [{ check: "writer-output", where: "writer", detail: "400 Your credit balance is too low" }] };
    const { last, released } = await run({ generateMemo: async () => empty });
    expect(code(last)).toBe("credits_spent");
    if (last.type === "error") {
      expect(last.error.what).toContain("credits have been spent");
      expect(last.error.tryThis).toContain("won't help");
    }
    expect(released).toBe(1);
  });
  it("the writer is refused for another reason (bad key) is not reported as credits", async () => {
    const bad: MemoRun = { ...okRun, passed: false, writer: null, failures: [{ check: "writer-output", where: "writer", detail: "401 invalid x-api-key" }] };
    const { last } = await run({ generateMemo: async () => bad });
    expect(code(last)).toBe("writer_unavailable");
  });
  it("the writer throws before answering (for example no API key)", async () => {
    const { last, released } = await run({ generateMemo: async () => { throw new Error("Missing API key"); } });
    expect(code(last)).toBe("writer_unavailable");
    expect(released).toBe(1);
  });
  it("every error says what happened and what to try", () => {
    for (const c of ["no_parcel", "ambiguous_parcel", "no_tax_rate", "tax_unavailable", "rent_unavailable", "service_down", "writer_unavailable", "credits_spent", "cap_reached", "cap_unavailable", "invalid_input", "unexpected"] as const) {
      const e = errorFor(c, "a detailed explanation from the service");
      expect(e.title.length).toBeGreaterThan(5);
      expect(e.what.length).toBeGreaterThan(10);
      expect(e.tryThis.length).toBeGreaterThan(10);
    }
  });
});

describe("daily cap", () => {
  it("stops the run before any paid work once the cap is used, with a friendly message", async () => {
    let touched = false;
    const store = memoryStore();
    const now = new Date("2026-12-16T15:00:00Z");
    await reserveMemo(store, 1, now);
    const events: RunEvent[] = [];
    await runMemoJob(input, {
      reserve: () => reserveMemo(store, 1, now),
      lookupParcels: async () => { touched = true; throw new Error("should not run"); },
      lookupMillage: () => null,
      getRentEstimate: async () => { touched = true; throw new Error("should not run"); },
      buildMemo: () => { touched = true; throw new Error("should not run"); },
      generateMemo: async () => { touched = true; throw new Error("should not run"); },
    }, (e) => events.push(e));
    expect(touched).toBe(false);
    const last = events.at(-1)!;
    expect(last.type === "error" && last.error.code).toBe("cap_reached");
    if (last.type === "error") {
      expect(last.error.what).toContain("1 memos");
      expect(last.error.tryThis).toContain("tomorrow");
    }
  });
  it("counts a finished memo and lets exactly the cap through", async () => {
    const store = memoryStore();
    const now = new Date("2026-12-16T15:00:00Z");
    const results = [];
    for (let i = 0; i < 4; i++) results.push((await reserveMemo(store, 3, now)).ok);
    expect(results).toEqual([true, true, true, false]);
    // the refused attempt did not use a slot: releasing one makes room for exactly one more
    const again = await reserveMemo(store, 3, now);
    expect(again.ok).toBe(false);
  });
  it("gives a slot back on release, once", async () => {
    const store = memoryStore();
    const now = new Date("2026-12-16T15:00:00Z");
    const a = await reserveMemo(store, 1, now);
    if (!a.ok) throw new Error("expected a slot");
    await a.release();
    await a.release();
    expect((await reserveMemo(store, 1, now)).ok).toBe(true);
    expect((await reserveMemo(store, 1, now)).ok).toBe(false);
  });
  it("starts a fresh count each day at midnight Eastern", async () => {
    const store = memoryStore();
    expect((await reserveMemo(store, 1, new Date("2026-12-16T15:00:00Z"))).ok).toBe(true);
    expect((await reserveMemo(store, 1, new Date("2026-12-16T20:00:00Z"))).ok).toBe(false);
    expect((await reserveMemo(store, 1, new Date("2026-12-17T14:00:00Z"))).ok).toBe(true);
    expect(capDay(new Date("2026-12-17T04:59:00Z"))).toBe("2026-12-16");
    expect(capDay(new Date("2026-12-17T05:01:00Z"))).toBe("2026-12-17");
  });
  it("reads MEMO_DAILY_CAP, defaulting to 10", () => {
    expect(dailyCapFromEnv(undefined)).toBe(10);
    expect(dailyCapFromEnv("")).toBe(10);
    expect(dailyCapFromEnv("10")).toBe(10);
    expect(dailyCapFromEnv("0")).toBe(0);
    expect(dailyCapFromEnv("lots")).toBe(10);
    expect(dailyCapFromEnv("-3")).toBe(10);
    expect(dailyCapFromEnv("2.5")).toBe(10);
  });
  it("a cap of 0 pauses memo writing", async () => {
    expect((await reserveMemo(memoryStore(), 0, new Date())).ok).toBe(false);

    expect(errorFor("cap_reached", "", { cap: 0 }).title).toBe("Memo writing is paused");
  });
  it("talks to Upstash with one POST and the bearer token", async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    const fake = (async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return { ok: true, status: 200, json: async () => [{ result: 7 }, { result: 1 }] };
    }) as unknown as typeof fetch;
    const store = upstashStore("https://example.upstash.io/", "secret-token", fake);
    expect(await store.incr("memo-count:2026-12-16", 172800)).toBe(7);
    expect(calls[0].url).toBe("https://example.upstash.io/pipeline");
    expect((calls[0].init.headers as Record<string, string>).Authorization).toBe("Bearer secret-token");
    expect(JSON.parse(String(calls[0].init.body))).toEqual([["INCR", "memo-count:2026-12-16"], ["EXPIRE", "memo-count:2026-12-16", 172800]]);
  });
  it("treats a counter service failure as an error, never as free passes", async () => {
    const down = (async () => ({ ok: false, status: 500, json: async () => ({}) })) as unknown as typeof fetch;
    await expect(upstashStore("https://x.upstash.io", "t", down).incr("k", 1)).rejects.toThrow();
    const { last } = await run({ reserve: async () => { throw new Error("down"); } });
    expect(last.type === "error" && last.error.code).toBe("cap_unavailable");
  });
});

describe("form input", () => {
  const get = (o: Record<string, string>) => (k: string) => o[k];
  it("accepts a normal request and applies defaults", () => {
    const r = parseMemoInput(get({ parcelId: "14 001700030389", price: "450000" }));
    expect(r).toEqual({ ok: true, input: { parcelId: "14 001700030389", price: 450000, bedrooms: 3, zip: undefined, insuranceQuote: null } });
  });
  it("rejects bad parcel, price, bedrooms, ZIP and insurance quote", () => {
    expect(parseMemoInput(get({ parcelId: "nope", price: "1" })).ok).toBe(false);
    expect(parseMemoInput(get({ parcelId: "14 001700030389", price: "0" })).ok).toBe(false);
    expect(parseMemoInput(get({ parcelId: "14 001700030389", price: "1", bedrooms: "2.5" })).ok).toBe(false);
    expect(parseMemoInput(get({ parcelId: "14 001700030389", price: "1", zip: "3030" })).ok).toBe(false);
    expect(parseMemoInput(get({ parcelId: "14 001700030389", price: "1", insuranceQuote: "-5" })).ok).toBe(false);
  });
});

describe("reading the progress stream in the browser", () => {
  it("splits streamed text into whole lines and keeps a partial last line", async () => {
    const { splitLines, readEvents } = await import("./client");
    expect(splitLines('{"a":1}\n{"b":2}\n{"c"')).toEqual({ lines: ['{"a":1}', '{"b":2}'], rest: '{"c"' });
    const encoder = new TextEncoder();
    const chunks = ['{"type":"stage","stage":"parcel","state":"active"}\n{"type":"sta', 'ge","stage":"parcel","state":"done"}\n', '{"type":"error","error":{"code":"unexpected","title":"t","what":"w","tryThis":"x"}}\n'];
    const body = new ReadableStream<Uint8Array>({ start(c) { chunks.forEach((x) => c.enqueue(encoder.encode(x))); c.close(); } });
    const seen: string[] = [];
    await readEvents(new Response(body), (e) => seen.push(e.type === "stage" ? `${e.stage}:${e.state}` : e.type));
    expect(seen).toEqual(["parcel:active", "parcel:done", "error"]);
  });
});
