import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { buildHistoryUrl, buildQueryUrl, looksLikeParcelId, lookupParcels, normalizeAddress, ParcelLookupError } from "./lookup";
import { ParcelSchema } from "./schema";

// Saved county responses. Tests never call the live service.
function fixture(name: string) {
  const path = fileURLToPath(new URL(`./fixtures/${name}.json`, import.meta.url));
  return JSON.parse(readFileSync(path, "utf8"));
}
// Answers the parcel query with `body`, and the value-history query with `history`.
const fakeFetch =
  (body: unknown, status = 200, history: unknown = fixture("value-history"), historyStatus = 200) =>
  async (url: string) => {
    const isHistory = url.includes("GlobalSearch");
    return {
      ok: (isHistory ? historyStatus : status) === 200,
      status: isHistory ? historyStatus : status,
      json: async () => (isHistory ? history : body),
    };
  };
const fixedNow = () => new Date("2026-12-11T12:00:00.000Z");

describe("normalizeAddress", () => {
  it("drops city/state/zip, upper-cases and strips punctuation", () => {
    expect(normalizeAddress("167 Peachtree St. SW, Atlanta, GA 30303")).toBe("167 PEACHTREE ST SW");
    expect(normalizeAddress("  12   o'brien   dr ")).toBe("12 O BRIEN DR");
  });
});

describe("parcel ID detection", () => {
  it("recognises pasted parcel IDs", () => {
    expect(looksLikeParcelId("14 007700060649")).toBe(true);
    expect(looksLikeParcelId("14007700060649")).toBe(true);
    expect(looksLikeParcelId("167 Peachtree St SW")).toBe(false);
  });
});

describe("buildQueryUrl", () => {
  it("builds a starts-with address query and escapes quotes", () => {
    const { url, matchedBy } = buildQueryUrl("5 O'Hara Ln, Atlanta");
    expect(matchedBy).toBe("address");
    expect(new URL(url).searchParams.get("where")).toBe("UPPER(Address) LIKE '5 O HARA LN%'");
  });
  it("builds an parcel ID query that tolerates the space", () => {
    const { url, matchedBy } = buildQueryUrl("14 007700060649");
    expect(matchedBy).toBe("parcelId");
    expect(new URL(url).searchParams.get("where")).toBe("ParcelID LIKE '14%007700060649'");
  });
});

describe("buildHistoryUrl", () => {
  it("asks for only value fields for the given parcels and recent years", () => {
    const params = new URL(buildHistoryUrl(["14 007700060649", "17 011100020073"], 2026)).searchParams;
    expect(params.get("where")).toBe("ParcelID IN ('14 007700060649', '17 011100020073') AND TaxYear >= 2024");
    expect(params.get("outFields")).toBe("ParcelID,TaxYear,ApprValue,Assessed");
  });
});

describe("lookupParcels", () => {
  it("returns a validated parcel with source URL and timestamp", async () => {
    const result = await lookupParcels("167 Peachtree St SW", fakeFetch(fixture("single-match")), fixedNow);
    expect(result.parcels).toHaveLength(1);
    const p = ParcelSchema.parse(result.parcels[0]);
    expect(p).toMatchObject({
      parcelId: "14 007700060649",
      address: "167 PEACHTREE ST SW",
      taxDistrict: "05W",
      propertyClass: "R3",
      livingUnits: 1,
      appraisedValue: 646000,
      assessedValue: 258400,
      valueTaxYear: 2026,
      retrievedAt: "2026-12-11T12:00:00.000Z",
    });
    expect(p.sourceUrl).toContain("gismaps.fultoncountyga.gov");
    expect(result.truncated).toBe(false);
    // Seller-side value history, oldest first, with its own source URL.
    expect(p.valueHistory.map((v) => v.taxYear)).toEqual([2024, 2025, 2026]);
    expect(p.valuesSourceUrl).toContain("GlobalSearch/MapServer/2");
  });

  it("keeps assessed at 40% of appraised in the fixture data", async () => {
    const result = await lookupParcels("167 Peachtree St SW", fakeFetch(fixture("single-match")), fixedNow);
    for (const v of result.parcels[0].valueHistory) {
      expect(v.assessedValue).toBeCloseTo(v.appraisedValue * 0.4, 0);
    }
  });

  it("still returns the parcel, with null values, if the value table fails", async () => {
    const result = await lookupParcels("167 Peachtree St SW", fakeFetch(fixture("single-match"), 200, {}, 500), fixedNow);
    expect(result.parcels).toHaveLength(1);
    expect(result.parcels[0]).toMatchObject({ assessedValue: null, appraisedValue: null, valueHistory: [], valuesSourceUrl: null });
  });

  it("matches value rows to the right parcel when several parcels match", async () => {
    const result = await lookupParcels("10 Peachtree", fakeFetch(fixture("multiple-matches")), fixedNow);
    expect(result.parcels.every((p) => p.valueHistory.length === 3)).toBe(true);
    expect(new Set(result.parcels.map((p) => p.appraisedValue)).size).toBe(2);
  });

  it("handles a parcel with no value rows", async () => {
    const result = await lookupParcels("167 Peachtree St SW", fakeFetch(fixture("single-match"), 200, fixture("value-history-empty")), fixedNow);
    expect(result.parcels[0].assessedValue).toBeNull();
  });

  it("returns every parcel when several match", async () => {
    const result = await lookupParcels("10 Peachtree", fakeFetch(fixture("multiple-matches")), fixedNow);
    expect(result.parcels.map((p) => p.address)).toEqual(["10 PEACHTREE PL", "10 PEACHTREE BATTLE AVE NW"]);
  });

  it("returns an empty list when nothing matches", async () => {
    const result = await lookupParcels("99999 Nowhere Rd", fakeFetch(fixture("no-match")), fixedNow);
    expect(result.parcels).toEqual([]);
  });

  it("rejects input that is not an address", async () => {
    await expect(lookupParcels("Peachtree Street", fakeFetch({}))).rejects.toBeInstanceOf(ParcelLookupError);
  });

  it("reports county HTTP errors and ArcGIS error bodies", async () => {
    await expect(lookupParcels("1 Main St", fakeFetch({}, 500))).rejects.toThrow(/HTTP 500/);
    await expect(lookupParcels("1 Main St", fakeFetch({ error: { code: 400 } }))).rejects.toThrow(/could not run/);
  });
});
