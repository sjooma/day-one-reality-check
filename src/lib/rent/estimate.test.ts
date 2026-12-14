import { describe, expect, it, vi } from "vitest";
import census from "./fixtures/census-acs-B25031-synthetic.json";
import geoMatch from "./fixtures/geocoder-167-peachtree.json";
import geoNone from "./fixtures/geocoder-no-match.json";
import hud from "./fixtures/hud-fmr-atlanta-trimmed.json";
import { createCache } from "./cache";
import { getRentEstimate } from "./estimate";
import { RentEstimateSchema } from "./schema";

const NOW = new Date("2026-12-14T12:00:00Z");

/** A fake fetch that serves saved fixtures. It fails the test if anything unexpected is requested. */
function fakeFetch(opts: { censusBody?: unknown; censusStatus?: number; hudStatus?: number; geo?: unknown } = {}) {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    const json = (body: unknown, status = 200) =>
      new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
    if (url.startsWith("https://www.huduser.gov/")) return json(hud, opts.hudStatus ?? 200);
    if (url.startsWith("https://api.census.gov/")) {
      if (opts.censusStatus && opts.censusStatus !== 200) return new Response("<html>missing key</html>", { status: 302, headers: { "content-type": "text/html" } });
      return json(opts.censusBody ?? census.bedrooms3_zip30305);
    }
    if (url.startsWith("https://geocoding.geo.census.gov/")) return json(opts.geo ?? geoMatch);
    throw new Error(`Unexpected network call to ${url}`);
  }) as unknown as typeof fetch & ReturnType<typeof vi.fn>;
}

const deps = (f: typeof fetch, extra = {}) => ({ hudToken: "t", censusKey: "SECRETKEY123", fetchImpl: f, cache: createCache(), now: NOW, ...extra });

describe("getRentEstimate with both sources", () => {
  it("builds low/mid/high from HUD and Census (ZIP 30305, 3 bedrooms)", async () => {
    const r = await getRentEstimate({ zip: "30305", bedrooms: 3 }, deps(fakeFetch()));
    if (!r.ok) throw new Error(r.reason);
    const e = r.estimate;
    expect(e.hudRent).toBe(2670); // from the real HUD fixture
    expect(e.censusMedianGrossRent).toBe(3000); // synthetic
    expect(e.low.monthly).toBe(2600); // min(2670, 3000 - 400)
    expect(e.mid.monthly).toBe(2835); // average of 2670 and 3000
    expect(e.high.monthly).toBe(3400); // max(2670, 3000 + 400)
    expect(e.zipMethod).toBe("user-typed");
    expect(e.howBuilt).toMatch(/average of HUD/);
  });

  it("attaches a source, data year and retrieved-at time to every figure", async () => {
    const r = await getRentEstimate({ zip: "30305", bedrooms: 3 }, deps(fakeFetch()));
    if (!r.ok) throw new Error(r.reason);
    for (const fig of [r.estimate.low, r.estimate.mid, r.estimate.high]) {
      for (const s of fig.sources) {
        expect(s.url).toMatch(/^https:\/\//);
        expect(s.dataYear).toBeTruthy();
        expect(s.retrievedAt).toBe(NOW.toISOString());
      }
    }
    const names = r.estimate.mid.sources.map((s) => s.dataYear);
    expect(names).toContain("FY2027");
    expect(names).toContain("ACS 5-year 2020-2024");
    expect(RentEstimateSchema.safeParse(r.estimate).success).toBe(true);
  });

  it("never puts the Census API key in the output", async () => {
    const r = await getRentEstimate({ zip: "30305", bedrooms: 3 }, deps(fakeFetch()));
    expect(JSON.stringify(r)).not.toContain("SECRETKEY123");
  });

  it("notes that Census gross rent includes utilities", async () => {
    const r = await getRentEstimate({ zip: "30305", bedrooms: 3 }, deps(fakeFetch()));
    if (!r.ok) throw new Error(r.reason);
    expect(r.estimate.caveats.join(" ")).toMatch(/includes utilities/);
  });

  it("adds a caveat when HUD and Census differ by more than 25%", async () => {
    // HUD 30318 3BR = 2220; make Census 3000 => gap 35%
    const f = fakeFetch({ censusBody: [["NAME", "B25031_005E", "B25031_005M", "z"], ["Z", "3000", "100", "30318"]] });
    const r = await getRentEstimate({ zip: "30318", bedrooms: 3 }, deps(f));
    if (!r.ok) throw new Error(r.reason);
    expect(r.estimate.caveats.join(" ")).toMatch(/differ by 35%/);
  });

  it("adds no disagreement caveat when they are close", async () => {
    const r = await getRentEstimate({ zip: "30305", bedrooms: 3 }, deps(fakeFetch())); // 2670 vs 3000 = 12%
    if (!r.ok) throw new Error(r.reason);
    expect(r.estimate.caveats.join(" ")).not.toMatch(/differ by/);
  });
});

describe("one source missing", () => {
  it("falls back to HUD alone when Census has no estimate", async () => {
    const f = fakeFetch({ censusBody: census.bedrooms3_zip30303_no_estimate });
    const r = await getRentEstimate({ zip: "30303", bedrooms: 3 }, deps(f));
    if (!r.ok) throw new Error(r.reason);
    expect(r.estimate.low.monthly).toBe(r.estimate.high.monthly);
    expect(r.estimate.censusMedianGrossRent).toBeNull();
    expect(r.estimate.caveats.join(" ")).toMatch(/Only one source/);
  });

  it("falls back to HUD alone when Census errors (bad key)", async () => {
    const r = await getRentEstimate({ zip: "30305", bedrooms: 3 }, deps(fakeFetch({ censusStatus: 302 })));
    if (!r.ok) throw new Error(r.reason);
    expect(r.estimate.hudRent).toBe(2670);
    expect(r.estimate.caveats.join(" ")).toMatch(/Census rent was unavailable/);
  });

  it("falls back to Census alone when HUD errors", async () => {
    const r = await getRentEstimate({ zip: "30305", bedrooms: 3 }, deps(fakeFetch({ hudStatus: 500 })));
    if (!r.ok) throw new Error(r.reason);
    expect(r.estimate.hudRent).toBeNull();
    expect(r.estimate.mid.monthly).toBe(3000);
    expect(r.estimate.low.monthly).toBe(2600);
  });

  it("skips a source whose key is not set, and says so", async () => {
    const r = await getRentEstimate({ zip: "30305", bedrooms: 3 }, deps(fakeFetch(), { censusKey: undefined }));
    if (!r.ok) throw new Error(r.reason);
    expect(r.estimate.caveats.join(" ")).toMatch(/no CENSUS_API_KEY/);
  });

  it("returns no estimate when both fail", async () => {
    const r = await getRentEstimate({ zip: "30305", bedrooms: 3 }, deps(fakeFetch({ hudStatus: 500, censusStatus: 302 })));
    expect(r.ok).toBe(false);
  });

  it("uses a margin-less Census median without inventing width", async () => {
    const f = fakeFetch({ censusBody: census.bedrooms3_zip30318_no_margin });
    const r = await getRentEstimate({ zip: "30318", bedrooms: 3 }, deps(f, { hudToken: undefined }));
    if (!r.ok) throw new Error(r.reason);
    expect(r.estimate.low.monthly).toBe(2300);
    expect(r.estimate.high.monthly).toBe(2300);
    expect(r.estimate.caveats.join(" ")).toMatch(/no margin of error/);
  });
});

describe("ZIP handling", () => {
  it("looks the ZIP up from the address when none is typed", async () => {
    const f = fakeFetch();
    const r = await getRentEstimate({ address: "167 Peachtree St SW, Atlanta", bedrooms: 3 }, deps(f));
    if (!r.ok) throw new Error(r.reason);
    expect(r.estimate.zip).toBe("30303");
    expect(r.estimate.zipMethod).toBe("census-geocoder");
    expect(r.estimate.caveats.join(" ")).toMatch(/looked up from the address/);
  });

  it("asks the user for a ZIP when the geocoder finds nothing", async () => {
    const r = await getRentEstimate({ address: "nowhere", bedrooms: 3 }, deps(fakeFetch({ geo: geoNone })));
    expect(r).toEqual({ ok: false, reason: expect.stringMatching(/Type the ZIP/) });
  });

  it("rejects a malformed ZIP and bad bedrooms", async () => {
    expect((await getRentEstimate({ zip: "3030", bedrooms: 3 }, deps(fakeFetch()))).ok).toBe(false);
    expect((await getRentEstimate({ zip: "30305", bedrooms: -1 }, deps(fakeFetch()))).ok).toBe(false);
    expect((await getRentEstimate({ zip: "30305", bedrooms: 2.5 }, deps(fakeFetch()))).ok).toBe(false);
  });
});

describe("bedrooms", () => {
  it("uses HUD's 4-bedroom figure for 5 bedrooms and says so", async () => {
    const f = fakeFetch({ censusBody: [["N", "B25031_007E", "B25031_007M", "z"], ["Z", "3500", "500", "30305"]] });
    const r = await getRentEstimate({ zip: "30305", bedrooms: 5 }, deps(f));
    if (!r.ok) throw new Error(r.reason);
    expect(r.estimate.hudRent).toBe(3170);
    expect(r.estimate.caveats.join(" ")).toMatch(/4-bedroom figure was used/);
    const censusCall = String(f.mock.calls.find((c: unknown[]) => String(c[0]).includes("census.gov/data"))![0]);
    expect(censusCall).toContain("B25031_007E");
  });
});

describe("caching", () => {
  it("calls HUD once for two lookups", async () => {
    const f = fakeFetch();
    const d = deps(f);
    await getRentEstimate({ zip: "30305", bedrooms: 3 }, d);
    await getRentEstimate({ zip: "30318", bedrooms: 2 }, d);
    const hudCalls = f.mock.calls.filter((c: unknown[]) => String(c[0]).includes("huduser")).length;
    expect(hudCalls).toBe(1);
  });
  it("sends the HUD token as a Bearer header", async () => {
    const f = fakeFetch();
    await getRentEstimate({ zip: "30305", bedrooms: 3 }, deps(f));
    const call = f.mock.calls.find((c: unknown[]) => String(c[0]).includes("huduser"))!;
    expect((call[1] as RequestInit).headers).toEqual({ Authorization: "Bearer t" });
  });
});
