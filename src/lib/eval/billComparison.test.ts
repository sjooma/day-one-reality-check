import { describe, expect, it } from "vitest";
import { assessorGap, compareRow, diagnose, excludedRows, parseBillsCsv, renderReport, summarize, type BillInput, type Day2Baseline, type ParcelFacts, type RowResult } from "./billComparison";
import { lookupMillage } from "@/lib/millage/lookup";

const header = "parcel_id,sale_price,sale_date,actual_2025_tax,bill_has_exemption,notes";
const atlanta = lookupMillage("05")!; // 40.909 mills, city tax is on the county bill
const eastPoint = lookupMillage("20")!; // bills its own city tax

/**
 * billYear: the county's 2025 assessed value (control Method B only).
 * atSale: the county's assessed value in the sale year, which is what the tax worker may see (appraised = assessed / 0.4).
 */
const facts = (billYear: number | null, atSale: number | null = null, district = "05"): ParcelFacts => ({
  address: "1 TEST ST",
  taxDistrict: district,
  assessedForBillYear: billYear,
  valuesAtSale: atSale === null ? null : { taxYear: 2024, assessedValue: atSale, appraisedValue: atSale / 0.4 },
  exemptionCode: null,
});
const input = (over: Partial<BillInput> = {}): BillInput => ({
  parcelId: "14 000000000001", salePrice: 300000, saleDate: "2024-05-01", actualTax: 4909.08, hasExemption: false, notes: "", ...over,
});

describe("parseBillsCsv", () => {
  it("reads rows, money formats, quoted notes, comments and blank lines", () => {
    const { rows, errors } = parseBillsCsv(`# comment\n${header}\n\n14 007700060649,"$300,000",2024-05-01,"$4,909.08",no,"flip, then rental"\n`);
    expect(errors).toEqual([]);
    expect(rows).toEqual([{ parcelId: "14 007700060649", salePrice: 300000, saleDate: "2024-05-01", actualTax: 4909.08, hasExemption: false, notes: "flip, then rental" }]);
  });
  it("reports bad rows with line numbers but keeps good ones", () => {
    const { rows, errors } = parseBillsCsv(`${header}\n14 1,abc,2024-01-01,100,no,\n14 2,100000,2024-01-01,100,maybe,\n14 3,100000,2024-01-01,2000,yes,`);
    expect(rows).toHaveLength(1);
    expect(rows[0].hasExemption).toBe(true);
    expect(errors).toHaveLength(2);
    expect(errors[0]).toMatch(/Row 2/);
    expect(errors[1]).toMatch(/Row 3.*yes or no/);
  });
  it("rejects a file with missing columns", () => {
    expect(parseBillsCsv("parcel_id,sale_price\n1,2").errors[0]).toMatch(/Missing column/);
  });
  it("tells you to rename the old actual_2025_bill column", () => {
    const old = "parcel_id,sale_price,sale_date,actual_2025_bill,bill_has_exemption,notes\n14 1,100000,2024-01-01,2000,no,";
    const r = parseBillsCsv(old);
    expect(r.rows).toEqual([]);
    expect(r.errors[0]).toMatch(/Rename the column "actual_2025_bill" to "actual_2025_tax"/);
  });
});

describe("compareRow: Method A is the tax worker", () => {
  it("price above the seller's value: high is tax at the price, low is the seller's tax", () => {
    // Seller assessed $100,000 -> $4,090.90. Price $300,000 -> assessed $120,000 -> $4,909.08.
    const r = compareRow(input({ actualTax: 4500 }), facts(100000, 100000), atlanta);
    expect(r.status).toBe("compared");
    expect(r.predictedHigh).toBe(4909.08);
    expect(r.predictedLow).toBe(4090.9);
    expect(r.insideRange).toBe(true);
    expect(r.errorHigh).toBeCloseTo((4909.08 - 4500) / 4500, 6);
  });
  it("price below the seller's value: tax can go down, and the high figure is still the larger one", () => {
    // Price $200,000 -> assessed $80,000 -> $3,272.72. Seller assessed $120,000 -> $4,909.08.
    const r = compareRow(input({ salePrice: 200000, actualTax: 3500 }), facts(120000, 120000), atlanta);
    expect(r.predictedHigh).toBe(4909.08);
    expect(r.predictedLow).toBe(3272.72);
    expect(r.insideRange).toBe(true);
  });
  it("marks a real tax outside the range as outside", () => {
    expect(compareRow(input({ actualTax: 6000 }), facts(100000, 100000), atlanta).insideRange).toBe(false);
    expect(compareRow(input({ actualTax: 3000 }), facts(100000, 100000), atlanta).insideRange).toBe(false);
  });
  it("with no sale-year value there is no low figure and no range check", () => {
    const r = compareRow(input(), facts(100000, null), atlanta);
    expect(r.predictedHigh).toBe(4909.08);
    expect(r.predictedLow).toBeNull();
    expect(r.insideRange).toBeNull();
  });
  it("never uses the 2025 county value to predict (no data leakage)", () => {
    const a = compareRow(input(), facts(50000, 100000), atlanta);
    const b = compareRow(input(), facts(500000, 100000), atlanta);
    expect(b.predictedHigh).toBe(a.predictedHigh);
    expect(b.predictedLow).toBe(a.predictedLow);
    expect(b.errorHigh).toBe(a.errorHigh);
    expect(b.predictedFromCountyValue).not.toBe(a.predictedFromCountyValue);
  });
});

describe("compareRow: Method B control and labels", () => {
  it("predicts from the 2025 county value", () => {
    const r = compareRow(input({ actualTax: 4500 }), facts(100000, 100000), atlanta);
    expect(r.predictedFromCountyValue).toBe(4090.9);
    expect(r.errorFromCountyValue).toBeCloseTo((4090.9 - 4500) / 4500, 6);
    expect(r.countyValueVsPrice).toBeCloseTo(100000 / 120000, 6);
  });
  it("compares county + school millage only for a city that bills separately, and labels the row", () => {
    const r = compareRow(input(), facts(null, null, "20"), eastPoint);
    expect(r.countySchoolOnly).toBe(true);
    expect(r.mills).toBe(eastPoint.countyBillMills);
    expect(r.mills!).toBeLessThan(eastPoint.totalMills);
    expect(r.predictedHigh).toBeCloseTo((0.4 * 300000 * eastPoint.countyBillMills) / 1000, 2);
    expect(r.message).toMatch(/bills its own city tax, so only county and school millage were compared/);
  });
  it("uses all-in millage for a city on the county bill", () => {
    const r = compareRow(input(), facts(null, null), atlanta);
    expect(r.countySchoolOnly).toBe(false);
    expect(r.mills).toBe(atlanta.totalMills);
  });
  it("does not score rows whose real bill had an exemption", () => {
    expect(compareRow(input({ hasExemption: true }), facts(100000), atlanta).status).toBe("left-out-exemption");
  });
  it("handles a missing parcel, missing rate and missing county value", () => {
    expect(compareRow(input(), null, atlanta).status).toBe("no-parcel");
    expect(compareRow(input(), facts(1), null).status).toBe("no-rate");
    const r = compareRow(input(), facts(null), atlanta);
    expect(r.predictedFromCountyValue).toBeNull();
    expect(r.errorFromCountyValue).toBeNull();
  });
});

describe("summarize and diagnose", () => {
  const rows = (n: number, actual: (i: number) => number, county: number | null) =>
    Array.from({ length: n }, (_, i) => compareRow(input({ actualTax: actual(i) }), facts(county), atlanta));

  it("computes mean error, share within 10% and median", () => {
    const s = summarize([
      compareRow(input({ actualTax: 4909.08 }), facts(120000), atlanta), // 0%
      compareRow(input({ actualTax: 4909.08 / 1.2 }), facts(120000), atlanta), // +20%
    ]);
    expect(s.fromPrice?.n).toBe(2);
    expect(s.fromPrice?.mape).toBeCloseTo(0.1, 6);
    expect(s.fromPrice?.withinTarget).toBe(0.5);
    expect(s.fromPrice?.medianError).toBeCloseTo(0.1, 6);
  });
  it("bias keeps the direction: +20% and -20% give 20% average miss but 0% bias", () => {
    const s = summarize([
      compareRow(input({ actualTax: 4909.08 / 1.2 }), facts(120000), atlanta), // we predict 20% high
      compareRow(input({ actualTax: 4909.08 / 0.8 }), facts(120000), atlanta), // we predict 20% low
    ]);
    expect(s.fromPrice?.mape).toBeCloseTo(0.2, 6);
    expect(s.fromPrice?.bias).toBeCloseTo(0, 6);
  });
  it("bias is positive when we lean high and negative when we lean low", () => {
    const high = summarize([compareRow(input({ actualTax: 4909.08 / 1.1 }), facts(1), atlanta)]);
    const low = summarize([compareRow(input({ actualTax: 4909.08 / 0.9 }), facts(1), atlanta)]);
    expect(high.fromPrice!.bias).toBeCloseTo(0.1, 6);
    expect(low.fromPrice!.bias).toBeCloseTo(-0.1, 6);
  });
  it("reports the share of real taxes inside the predicted range, skipping rows with no range", () => {
    const s = summarize([
      compareRow(input({ actualTax: 4500 }), facts(1, 100000), atlanta), // inside
      compareRow(input({ actualTax: 6000 }), facts(1, 100000), atlanta), // outside
      compareRow(input({ actualTax: 4500 }), facts(1, null), atlanta), // no range
    ]);
    expect(s.insideRange).toEqual({ n: 2, share: 0.5 });
  });
  it("says to wait when there are fewer than 10 scored rows", () => {
    expect(diagnose(summarize(rows(3, () => 4909.08, 120000)))).toMatch(/Only 3/);
  });
  it("blames reassessment when the county value fits but the price does not", () => {
    // Actual taxes equal tax on county value (96,000 assessed), price method over-predicts by ~25%.
    const actual = (96000 * 40.909) / 1000;
    expect(diagnose(summarize(rows(10, () => actual, 96000)))).toMatch(/not yet reassessing/);
  });
  it("blames the rates when even the county value misses", () => {
    expect(diagnose(summarize(rows(10, () => 9000, 96000)))).toMatch(/Suspect the rates/);
  });
});

describe("renderReport", () => {
  it("shows bias, the range check, the control method, labels and each row", () => {
    const report = renderReport(
      [
        compareRow(input(), facts(120000, 100000), atlanta),
        compareRow(input({ parcelId: "14 000000000002" }), facts(null, null, "20"), eastPoint),
        compareRow(input({ parcelId: "bad" }), null, null),
      ],
      "2026-12-11T00:00:00Z",
    );
    expect(report).toMatch(/Method A/);
    expect(report).toMatch(/Method B/);
    expect(report).toMatch(/Bias \(\+ = we lean high\)/);
    expect(report).toMatch(/Real tax inside A's low-high range/);
    expect(report).toMatch(/Actual tax/);
    expect(report).toMatch(/county \+ school only/);
    expect(report).toMatch(/14 000000000001/);
    expect(report).toMatch(/no-parcel/);
  });
});

describe("assessor gap, excluded rows and the Day 2 comparison", () => {
  const mk = (ratio: number | null, status: RowResult["status"] = "compared", message?: string): RowResult => ({
    input: { parcelId: `11 ${ratio}`, salePrice: 100000, saleDate: "2024-06-01", actualTax: 1000, hasExemption: status === "left-out-exemption", notes: "" },
    status,
    message,
    countyValueVsPrice: ratio,
    errorHigh: 0.05,
    predictedHigh: 1050,
    predictedLow: 900,
    insideRange: true,
    errorFromCountyValue: 0,
    predictedFromCountyValue: 1000,
  });
  it("assessor gap: median ratio, mean shortfall and share below 1.00, ignoring unscored rows", () => {
    const gap = assessorGap([mk(0.8), mk(0.9), mk(1.1), mk(0.5, "left-out-exemption"), mk(null)]);
    expect(gap?.n).toBe(3);
    expect(gap?.medianRatio).toBeCloseTo(0.9);
    expect(gap?.meanGap).toBeCloseTo((0.2 + 0.1 - 0.1) / 3);
    expect(gap?.shareBelowPrice).toBeCloseTo(2 / 3);
    expect(assessorGap([])).toBeNull();
  });
  it("lists every row that was read but not scored, with the reason", () => {
    const out = excludedRows([mk(0.9), mk(0.9, "left-out-exemption"), mk(null, "no-parcel", "Parcel ID not found in the county layer.")]);
    expect(out).toHaveLength(2);
    expect(out[0].reason).toMatch(/exemption/);
    expect(out[1].reason).toMatch(/not found/);
  });
  it("the report shows Day 2 next to today and the excluded list", () => {
    const baseline: Day2Baseline = {
      label: "test baseline",
      parcels: 10,
      A: { mape: 0.267, bias: 0.246, within: 0.5, median: 0.05 },
      B: { mape: 0.286, bias: 0.057, within: 0.5 },
      insideRange: 0.6,
      insideRangeN: 10,
      countyValueVsPrice: [{ parcelId: "x", ratio: 0.8 }, { parcelId: "y", ratio: 1 }],
    };
    const md = renderReport([mk(0.9), mk(0.9, "left-out-exemption")], "2026-12-17T00:00:00.000Z", baseline);
    expect(md).toContain("## Day 2 next to today");
    expect(md).toContain("26.7%");
    expect(md).toContain("## Excluded parcels");
    expect(md).toContain("Assessor gap");
    expect(md).toContain("smoke test");
  });
});
