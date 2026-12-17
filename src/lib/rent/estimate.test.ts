import { describe, expect, it, vi } from "vitest";
import census30305 from "./fixtures/census-acs-30305-3br.json"; // REAL Census response (top-coded median)
import census30318 from "./fixtures/census-acs-30318-3br.json"; // REAL Census response
import synthetic from "./fixtures/census-acs-B25031-synthetic.json"; // made up: only Census's special codes
import geoMatch from "./fixtures/geocoder-167-peachtree.json";
import geoNone from "./fixtures/geocoder-no-match.json";
import hud from "./fixtures/hud-fmr-atlanta-trimmed.json";
import { createCache } from "./cache";
import { getRentEstimate } from "./estimate";
import { HUD_PUBLIC_URL, HUD_URL } from "./hud";
import { RentEstimateSchema } from "./schema";

const NOW = new Date("2026-12-14T12:00:00Z");

const REAL_CENSUS: Record<string, unknown> = { "30305": census30305, "30318": census30318 };

/** A fake fetch that serves saved fixtures. It throws if anything unexpected is requested. */
function fakeFetch(opts: { censusBody?: unknown; censusStatus?: number; hudStatus?: number; geo?: unknown } = {}) {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    const json = (body: unknown, status = 200) =>
      new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
    if (url.startsWith("https://www.huduser.gov/")) return json(hud, opts.hudStatus ?? 200);
    if (url.startsWith("https://api.census.gov/")) {
      if (opts.censusStatus && opts.censusStatus !== 200) {
        return new Response("<html>missing key</html>", { status: 302, headers: { "content-type": "text/html" } });
      }
      const zip = /tabulation%20area:(\d{5})/.exec(url)?.[1] ?? "";
      return json(opts.censusBody ?? REAL_CENSUS[zip] ?? synthetic.no_estimate);
    }
    if (url.startsWith("https://geocoding.geo.census.gov/")) return json(opts.geo ?? geoMatch);
    throw new Error(`Unexpected network call to ${url}`);
  }) as unknown as typeof fetch & ReturnType<typeof vi.fn>;
}

const deps = (f: typeof fetch, extra = {}) => ({ hudToken: "t", censusKey: "SECRETKEY123", fetchImpl: f, cache: createCache(), now: NOW, ...extra });

describe("the HUD source link a reader sees", () => {
  it("is HUD's public page, not the key-protected data address, while the data is still fetched from the API", async () => {
    const f = fakeFetch();
    const r = await getRentEstimate({ zip: "30318", bedrooms: 3 }, deps(f));
    if (!r.ok) throw new Error(r.reason);
    const urls = [r.estimate.low, r.estimate.mid, r.estimate.high].flatMap((x) => x.sources.map((s) => s.url));
    expect(urls).toContain(HUD_PUBLIC_URL);
    expect(urls).not.toContain(HUD_URL);
    expect(f).toHaveBeenCalledWith(HUD_URL, expect.anything());
  });
});

describe("both sources, real data for ZIP 30318 (3 bedrooms)", () => {
  it("builds low/mid/high from HUD $2,220 and Census $2,078 +/- $330", async () => {
    const r = await getRentEstimate({ zip: "30318", bedrooms: 3 }, deps(fakeFetch()));
    if (!r.ok) throw new Error(r.reason);
    const e = r.estimate;
    expect(e.hudRent).toBe(2220);
    expect(e.censusMedianGrossRent).toBe(2078);
    expect(e.censusMarginOfError).toBe(330);
    expect(e.low.monthly).toBe(1748); // min(2220, 2078 - 330)
    expect(e.mid.monthly).toBe(2149); // average of 2220 and 2078
    expect(e.high.monthly).toBe(2408); // max(2220, 2078 + 330)
    expect(e.zipMethod).toBe("user-typed");
    expect(e.howBuilt).toMatch(/average of HUD/);
  });

  it("attaches a source, data year and retrieved-at time to every figure", async () => {
    const r = await getRentEstimate({ zip: "30318", bedrooms: 3 }, deps(fakeFetch()));
    if (!r.ok) throw new Error(r.reason);
    for (const fig of [r.estimate.low, r.estimate.mid, r.estimate.high]) {
      for (const s of fig.sources) {
        expect(s.url).toMatch(/^https:\/\//);
        expect(s.dataYear).toBeTruthy();
        expect(s.retrievedAt).toBe(NOW.toISOString());
      }
    }
    const years = r.estimate.mid.sources.map((s) => s.dataYear);
    expect(years).toContain("FY2027");
    expect(years).toContain("ACS 5-year 2020-2024");
    expect(RentEstimateSchema.safeParse(r.estimate).success).toBe(true);
  });

  it("never puts the Census API key in the output", async () => {
    const r = await getRentEstimate({ zip: "30318", bedrooms: 3 }, deps(fakeFetch()));
    expect(JSON.stringify(r)).not.toContain("SECRETKEY123");
  });

  it("notes that Census gross rent includes utilities", async () => {
    const r = await getRentEstimate({ zip: "30318", bedrooms: 3 }, deps(fakeFetch()));
    if (!r.ok) throw new Error(r.reason);
    expect(r.estimate.caveats.join(" ")).toMatch(/includes utilities/);
  });

  it("adds no disagreement caveat when they are close (HUD vs Census differ by 7%)", async () => {
    const r = await getRentEstimate({ zip: "30318", bedrooms: 3 }, deps(fakeFetch()));
    if (!r.ok) throw new Error(r.reason);
    expect(r.estimate.caveats.join(" ")).not.toMatch(/differ by/);
  });

  it("adds a caveat when HUD and Census differ by more than 25%", async () => {
    // Same real HUD rent ($2,220) but a Census median of $3,000 typed in for this test: a 35% gap.
    const f = fakeFetch({ censusBody: [["NAME", "B25031_005E", "B25031_005M", "z"], ["Z", "3000", "100", "30318"]] });
    const r = await getRentEstimate({ zip: "30318", bedrooms: 3 }, deps(f));
    if (!r.ok) throw new Error(r.reason);
    expect(r.estimate.caveats.join(" ")).toMatch(/differ by 35%/);
  });
});

describe("Census top-coded median (real data, ZIP 30305)", () => {
  it("treats 3,501 as a floor, not an exact median", async () => {
    const r = await getRentEstimate({ zip: "30305", bedrooms: 3 }, deps(fakeFetch()));
    if (!r.ok) throw new Error(r.reason);
    const e = r.estimate;
    expect(e.hudRent).toBe(2670);
    expect(e.censusMedianGrossRent).toBe(3501);
    expect(e.low.monthly).toBe(2670);
    expect(e.mid.monthly).toBe(2670); // not pulled up by the floor
    expect(e.high.monthly).toBe(3501);
    expect(e.high.sources.map((s) => s.name).join()).toMatch(/Census/);
    const text = e.caveats.join(" ");
    expect(text).toMatch(/or more \(the top of its scale\)/);
    expect(text).toMatch(/minimum, not a ceiling/);
    expect(text).not.toMatch(/no margin of error/);
  });

  it("with Census alone, reports the floor and a zero-width range", async () => {
    const r = await getRentEstimate({ zip: "30305", bedrooms: 3 }, deps(fakeFetch(), { hudToken: undefined }));
    if (!r.ok) throw new Error(r.reason);
    expect(r.estimate.low.monthly).toBe(3501);
    expect(r.estimate.high.monthly).toBe(3501);
    expect(r.estimate.howBuilt).toMatch(/is a floor/);
  });
});

describe("one source missing", () => {
  it("falls back to HUD alone when Census has no estimate", async () => {
    const f = fakeFetch({ censusBody: synthetic.no_estimate });
    const r = await getRentEstimate({ zip: "30303", bedrooms: 3 }, deps(f));
    if (!r.ok) throw new Error(r.reason);
    expect(r.estimate.low.monthly).toBe(r.estimate.high.monthly);
    expect(r.estimate.censusMedianGrossRent).toBeNull();
    expect(r.estimate.caveats.join(" ")).toMatch(/Only one source/);
  });

  it("falls back to HUD alone when Census errors (bad key)", async () => {
    const r = await getRentEstimate({ zip: "30318", bedrooms: 3 }, deps(fakeFetch({ censusStatus: 302 })));
    if (!r.ok) throw new Error(r.reason);
    expect(r.estimate.hudRent).toBe(2220);
    expect(r.estimate.caveats.join(" ")).toMatch(/Census rent was unavailable/);
  });

  it("falls back to Census alone when HUD errors", async () => {
    const r = await getRentEstimate({ zip: "30318", bedrooms: 3 }, deps(fakeFetch({ hudStatus: 500 })));
    if (!r.ok) throw new Error(r.reason);
    expect(r.estimate.hudRent).toBeNull();
    expect(r.estimate.mid.monthly).toBe(2078);
    expect(r.estimate.low.monthly).toBe(1748);
    expect(r.estimate.high.monthly).toBe(2408);
  });

  it("skips a source whose key is not set, and says so", async () => {
    const r = await getRentEstimate({ zip: "30318", bedrooms: 3 }, deps(fakeFetch(), { censusKey: undefined }));
    if (!r.ok) throw new Error(r.reason);
    expect(r.estimate.caveats.join(" ")).toMatch(/no CENSUS_API_KEY/);
  });

  it("returns no estimate when both fail", async () => {
    const r = await getRentEstimate({ zip: "30318", bedrooms: 3 }, deps(fakeFetch({ hudStatus: 500, censusStatus: 302 })));
    expect(r.ok).toBe(false);
  });
});

describe("Census's special margin codes (synthetic inputs)", () => {
  it("margin not computed (-222222222): no invented width, and says so", async () => {
    const f = fakeFetch({ censusBody: synthetic.margin_not_computed });
    const r = await getRentEstimate({ zip: "30318", bedrooms: 3 }, deps(f, { hudToken: undefined }));
    if (!r.ok) throw new Error(r.reason);
    expect(r.estimate.low.monthly).toBe(2300);
    expect(r.estimate.high.monthly).toBe(2300);
    expect(r.estimate.caveats.join(" ")).toMatch(/no margin of error/);
  });

  it("controlled estimate (-555555555): margin is zero, with no scary caveat", async () => {
    const f = fakeFetch({ censusBody: synthetic.controlled_margin_zero });
    const r = await getRentEstimate({ zip: "30318", bedrooms: 3 }, deps(f, { hudToken: undefined }));
    if (!r.ok) throw new Error(r.reason);
    expect(r.estimate.censusMarginOfError).toBe(0);
    expect(r.estimate.caveats.join(" ")).not.toMatch(/no margin of error/);
  });
});

describe("ZIP handling", () => {
  it("looks the ZIP up from the address when none is typed", async () => {
    const r = await getRentEstimate({ address: "167 Peachtree St SW, Atlanta", bedrooms: 3 }, deps(fakeFetch()));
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
    expect((await getRentEstimate({ zip: "30318", bedrooms: -1 }, deps(fakeFetch()))).ok).toBe(false);
    expect((await getRentEstimate({ zip: "30318", bedrooms: 2.5 }, deps(fakeFetch()))).ok).toBe(false);
  });
});

describe("bedrooms", () => {
  it("uses HUD's 4-bedroom figure for 5 bedrooms and says so", async () => {
    const f = fakeFetch({ censusBody: [["N", "B25031_007E", "B25031_007M", "z"], ["Z", "2600", "500", "30305"]] });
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
    expect(f.mock.calls.filter((c: unknown[]) => String(c[0]).includes("huduser")).length).toBe(1);
  });
  it("sends the HUD token as a Bearer header", async () => {
    const f = fakeFetch();
    await getRentEstimate({ zip: "30318", bedrooms: 3 }, deps(f));
    const call = f.mock.calls.find((c: unknown[]) => String(c[0]).includes("huduser"))!;
    expect((call[1] as RequestInit).headers).toEqual({ Authorization: "Bearer t" });
  });
});
