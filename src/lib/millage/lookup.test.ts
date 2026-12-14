import { describe, expect, it } from "vitest";
import { COUNTY_MILLS, JURISDICTIONS, SCHOOL_MILLS } from "./data";
import { lookupMillage, parseTaxDistrict, taxAtPurchasePrice, taxFromAssessedValue } from "./lookup";

describe("our sums match the totals the Tax Commissioner published for 2025", () => {
  const confirmed = JURISDICTIONS.filter((j) => j.publishedTotalMills !== null);

  it("covers the jurisdictions we claim are confirmed", () => {
    expect(confirmed.map((j) => j.prefix).sort()).toEqual(["05", "35", "40", "50", "55", "57", "59", "65", "70"]);
    for (const j of JURISDICTIONS) {
      expect(j.confidence === "confirmed-by-published-total").toBe(j.publishedTotalMills !== null);
    }
  });

  for (const j of confirmed) {
    it(`${j.name}: county + schools + local = ${j.publishedTotalMills}`, () => {
      const result = lookupMillage(`${j.prefix}`);
      expect(result?.totalMills).toBeCloseTo(j.publishedTotalMills as number, 3);
    });
  }
});

describe("lookupMillage", () => {
  it("builds Atlanta's rate from sourced components", () => {
    const r = lookupMillage("05W");
    expect(r?.jurisdiction).toBe("City of Atlanta");
    expect(r?.components.map((c) => c.name)).toEqual(["Fulton County", "Atlanta Public Schools", "City of Atlanta"]);
    expect(r?.totalMills).toBe(40.909);
    expect(r?.year).toBe(2025);
    expect(r?.components.every((c) => c.source.url.startsWith("https://"))).toBe(true);
  });

  it("uses Fulton County Schools outside Atlanta", () => {
    const r = lookupMillage("59");
    expect(r?.totalMills).toBe(round(COUNTY_MILLS + SCHOOL_MILLS.fulton + 4.731));
    expect(r?.components[1].name).toBe("Fulton County Schools");
  });

  it("warns about special sub-districts instead of silently ignoring them", () => {
    expect(lookupMillage("05W")?.caveats.join(" ")).toMatch(/sub-district/);
    expect(lookupMillage("59")?.caveats.join(" ")).not.toMatch(/sub-district/);
  });

  it("flags disputed and state-report-only rates", () => {
    expect(lookupMillage("25")?.confidence).toBe("disputed");
    expect(lookupMillage("20")?.confidence).toBe("state-report-only");
    expect(lookupMillage("20")?.caveats.join(" ")).toMatch(/state report only/);
  });

  it("returns null for unknown or missing districts rather than guessing", () => {
    expect(lookupMillage(null)).toBeNull();
    expect(lookupMillage("")).toBeNull();
    expect(lookupMillage("99")).toBeNull();
    expect(lookupMillage("ABC")).toBeNull();
  });

  it("is case and whitespace tolerant", () => {
    expect(lookupMillage(" 05w ")?.totalMills).toBe(40.909);
  });
});

describe("parseTaxDistrict", () => {
  it("splits prefix and suffix", () => {
    expect(parseTaxDistrict("05W")).toEqual({ prefix: "05", suffix: "W" });
    expect(parseTaxDistrict("05AZ")).toEqual({ prefix: "05", suffix: "AZ" });
    expect(parseTaxDistrict("59")).toEqual({ prefix: "59", suffix: "" });
    expect(parseTaxDistrict("5")).toBeNull();
  });
});

describe("tax math", () => {
  it("taxes assessed value by mills", () => {
    expect(taxFromAssessedValue(120000, 40.909)).toBe(4909.08);
    expect(taxFromAssessedValue(0, 40.909)).toBe(0);
  });

  it("the plan's $300,000 Atlanta example comes to about $4,909, not $4,700", () => {
    // The plan used "roughly 39 mills". The Tax Commissioner's published 2025 total is 40.909.
    const r = lookupMillage("05");
    expect(taxAtPurchasePrice(300000, r!.totalMills)).toBe(4909.08);
  });

  it("a Sandy Springs $300,000 purchase", () => {
    expect(taxAtPurchasePrice(300000, lookupMillage("59")!.totalMills)).toBe(3702);
  });
});

function round(n: number) {
  return Math.round(n * 1000) / 1000;
}

describe("what appears on the county bill", () => {
  it("leaves out the city levy for cities that bill separately (Alpharetta, East Point, Roswell)", () => {
    for (const district of ["10", "20", "45"]) {
      const m = lookupMillage(district)!;
      expect(m.localTaxOnCountyBill, district).toBe(false);
      expect(m.countyBillMills, district).toBeCloseTo(m.totalMills - m.localMills, 3);
    }
    expect(lookupMillage("10")!.countyBillMills).toBeCloseTo(26.119, 3); // 31.869 - 5.75
  });

  it("keeps the city levy for county-billed cities and the Fulton Industrial district", () => {
    for (const district of ["05", "59", "57", "35", "65", "55", "50", "40", "70"]) {
      const m = lookupMillage(district)!;
      expect(m.localTaxOnCountyBill, district).toBe(true);
      expect(m.countyBillMills, district).toBe(m.totalMills);
    }
  });
});
