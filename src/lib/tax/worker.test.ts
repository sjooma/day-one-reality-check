import { describe, expect, it } from "vitest";
import { lookupMillage } from "@/lib/millage/lookup";
import type { Parcel } from "@/lib/parcel/schema";
import { GEORGIA_RULES } from "./rules/georgia";
import { estimateTax, TaxEstimateSchema } from "./worker";

/** A parcel like 167 Peachtree St SW: appraised 646,000, assessed 258,400, Atlanta (40.909 mills). */
const parcel = (over: Partial<Parcel> = {}): Parcel => ({
  parcelId: "14 007700060649",
  taxYear: 2027,
  address: "167 PEACHTREE ST SW",
  owner: null,
  taxDistrict: "05W",
  assessedValue: 258400,
  appraisedValue: 646000,
  livingUnits: 1,
  propertyClass: "R3",
  landUseCode: "107",
  exemptionCode: null,
  landAcres: 0.0456,
  valueTaxYear: 2026,
  valueHistory: [],
  valuesSourceUrl: "https://example.com/values",
  sourceUrl: "https://example.com/parcel",
  retrievedAt: "2026-12-12T00:00:00.000Z",
  ...over,
});
const atlanta = lookupMillage("05W");

describe("price above the county's current value", () => {
  it("brackets the tax between the seller's value and your price", () => {
    const e = estimateTax(parcel(), 800000, atlanta);
    expect(e.unavailableReason).toBeNull();
    expect(e.high).toBe(13090.88); // 40% of 800,000 x 40.909 mills
    expect(e.low).toBe(10570.89); // county keeps 258,400 assessed
    expect(e.sellerTaxBeforeExemptions).toBe(10570.89);
    expect(e.mills).toBe(40.909);
    expect(e.millageYear).toBe(2025);
    expect(TaxEstimateSchema.safeParse(e).success).toBe(true);
  });
});

describe("price below the county's current value", () => {
  it("lets the tax go down, but keeps the current value as the high case", () => {
    const e = estimateTax(parcel(), 400000, atlanta);
    expect(e.low).toBe(6545.44); // reassessed at 400,000
    expect(e.high).toBe(10570.89); // county keeps its current value: the sale price is no longer a legal cap
    expect(e.low!).toBeLessThan(e.sellerTaxBeforeExemptions!);
    expect(e.caveats.join(" ")).toMatch(/below the county's current value/);
  });
});

describe("unknown tax district", () => {
  it("returns no numbers and says why, instead of guessing", () => {
    const e = estimateTax(parcel({ taxDistrict: "99" }), 300000, lookupMillage("99"));
    expect(e.high).toBeNull();
    expect(e.low).toBeNull();
    expect(e.mills).toBeNull();
    expect(e.unavailableReason).toMatch(/don't have a tax rate for district 99/);
    expect(e.ruleIds).toEqual([]);
  });
  it("handles a parcel with no tax district at all", () => {
    const e = estimateTax(parcel({ taxDistrict: null }), 300000, lookupMillage(null));
    expect(e.unavailableReason).toMatch(/\(unknown\)/);
  });
});

describe("missing values", () => {
  it("gives a high figure only, with no low case, when the county value is unavailable", () => {
    const e = estimateTax(parcel({ assessedValue: null, appraisedValue: null }), 300000, atlanta);
    expect(e.high).toBe(4909.08);
    expect(e.low).toBeNull();
    expect(e.sellerTaxBeforeExemptions).toBeNull();
    expect(e.caveats.join(" ")).toMatch(/no low case/);
  });
  it("derives the assessed value from the appraised value if only that is present", () => {
    const e = estimateTax(parcel({ assessedValue: null }), 800000, atlanta);
    expect(e.sellerTaxBeforeExemptions).toBe(10570.89);
  });
  it("rejects an unusable price", () => {
    for (const bad of [0, -5, NaN, Infinity]) {
      const e = estimateTax(parcel(), bad, atlanta);
      expect(e.high).toBeNull();
      expect(e.unavailableReason).toMatch(/asking price/);
    }
  });
});

describe("rules and caveats", () => {
  it("only cites rules that exist, and does not apply the repealed sale cap", () => {
    const e = estimateTax(parcel(), 800000, atlanta);
    const known = GEORGIA_RULES.map((r) => r.id as string);
    for (const id of [...e.ruleIds, ...e.notAppliedRuleIds]) expect(known).toContain(id);
    expect(e.ruleIds).toEqual(expect.arrayContaining(["GA-ASSESS-40", "GA-HOMESTEAD", "GA-JAN1"]));
    expect(e.ruleIds).not.toContain("GA-SALE-CAP");
    expect(e.notAppliedRuleIds).toEqual(["GA-SALE-CAP"]);
    expect(e.caveats.join(" ")).toMatch(/no longer caps/);
  });

  it("flags a sub-district (05W) from the millage caveats", () => {
    expect(estimateTax(parcel(), 800000, atlanta).caveats.join(" ")).toMatch(/sub-district/);
    expect(estimateTax(parcel({ taxDistrict: "59" }), 800000, lookupMillage("59")).caveats.join(" ")).not.toMatch(/sub-district/);
  });

  it("warns when the seller has an exemption that won't transfer", () => {
    const e = estimateTax(parcel({ exemptionCode: "HA01S" }), 800000, atlanta);
    expect(e.ruleIds).toContain("GA-HB581-NO-TRANSFER");
    expect(e.caveats.join(" ")).toMatch(/HA01S.*does not pass to a buyer/);
    expect(estimateTax(parcel(), 800000, atlanta).ruleIds).not.toContain("GA-HB581-NO-TRANSFER");
  });

  it("says a city's tax is billed separately when it is not on the county bill", () => {
    const eastPoint = estimateTax(parcel({ taxDistrict: "20" }), 300000, lookupMillage("20"));
    expect(eastPoint.low).toBe(4694.28); // 40% of 300,000 x 39.119 mills
    expect(eastPoint.high).toBe(10108.35); // seller's value kept
    expect(eastPoint.ruleIds).toContain("FULTON-BILL-SCOPE");
    expect(eastPoint.caveats.join(" ")).toMatch(/City of East Point bills its own property tax/);
    // The county bill leaves out East Point's own levy; the total still includes it.
    const m = lookupMillage("20")!;
    expect(m.localTaxOnCountyBill).toBe(false);
    expect(m.countyBillMills).toBeCloseTo(m.totalMills - m.localMills, 3);
    expect(eastPoint.countyBillHigh!).toBeLessThan(eastPoint.high!);
    expect(eastPoint.countyBillHigh! + eastPoint.separateCityTaxHigh!).toBeCloseTo(eastPoint.high!, 2);
    for (const district of ["05W", "59", "57", "35", "65", "55", "50", "40"]) {
      const e = estimateTax(parcel({ taxDistrict: district }), 300000, lookupMillage(district));
      expect(e.ruleIds, district).not.toContain("FULTON-BILL-SCOPE");
      expect(e.separateCityTaxHigh, district).toBeNull();
      expect(e.countyBillHigh, district).toBe(e.high);
    }
  });

  it("flags a disputed rate (Fairburn)", () => {
    const e = estimateTax(parcel({ taxDistrict: "25" }), 300000, lookupMillage("25"));
    expect(e.caveats.join(" ")).toMatch(/Sources disagree/);
  });

  it("never returns low above high", () => {
    for (const price of [50000, 258400 / 0.4, 646000, 5000000]) {
      const e = estimateTax(parcel(), price, atlanta);
      expect(e.low!).toBeLessThanOrEqual(e.high!);
    }
  });
});
