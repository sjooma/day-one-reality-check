import { describe, expect, it } from "vitest";
import { demoChoices, demoEnabled, DEMO_SAMPLES, findDemo, runDemo } from "./demo";
import type { RunEvent } from "./events";

const none = async () => {};
const collect = async (input: Parameters<typeof runDemo>[0]) => {
  const events: RunEvent[] = [];
  await runDemo(input, (e) => events.push(e), { wait: none });
  return events;
};

describe("demo mode", () => {
  it("is on only for 1 or true", () => {
    expect(demoEnabled("1")).toBe(true);
    expect(demoEnabled("TRUE")).toBe(true);
    expect(demoEnabled(undefined)).toBe(false);
    expect(demoEnabled("0")).toBe(false);
  });
  it("has three saved memos with no parcel owner names and each ends with a source list", () => {
    expect(DEMO_SAMPLES).toHaveLength(3);
    for (const s of DEMO_SAMPLES) {
      expect(Object.keys(s.result.memo.sources).length).toBeGreaterThan(5);
      expect(JSON.stringify(s)).not.toMatch(/"owner"/i);
    }
  });
  it("matches a saved deal by parcel, price and bedrooms", () => {
    const s = DEMO_SAMPLES[0];
    expect(findDemo({ parcelId: s.parcelId, price: s.price, bedrooms: s.bedrooms, insuranceQuote: null })).toBe(s);
    expect(findDemo({ parcelId: s.parcelId, price: s.price + 1, bedrooms: s.bedrooms, insuranceQuote: null })).toBeNull();
    expect(findDemo({ parcelId: s.parcelId.replace(" ", "  "), price: s.price, bedrooms: s.bedrooms, insuranceQuote: null })).toBe(s);
  });
  it("streams all six stages in order, then the saved result", async () => {
    const s = DEMO_SAMPLES[1];
    const events = await collect({ parcelId: s.parcelId, price: s.price, bedrooms: s.bedrooms, insuranceQuote: null });
    const done = events.flatMap((e) => (e.type === "stage" && e.state === "done" ? [e.stage] : []));
    expect(done).toEqual(["parcel", "tax", "rent", "costs", "writing", "checking"]);
    const last = events.at(-1);
    expect(last?.type).toBe("result");
    if (last?.type === "result") expect(last.result.memo.parcel.parcelId).toBe(s.parcelId);
  });
  it("an unknown deal gets a plain error that lists the saved deals", async () => {
    const events = await collect({ parcelId: "14 000000000000", price: 100000, bedrooms: 3, insuranceQuote: null });
    expect(events).toHaveLength(1);
    const e = events[0];
    expect(e.type).toBe("error");
    if (e.type === "error") {
      expect(e.error.code).toBe("invalid_input");
      for (const c of demoChoices()) expect(e.error.what).toContain(c);
    }
  });
});
