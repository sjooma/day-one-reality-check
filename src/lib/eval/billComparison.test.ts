import { describe, expect, it } from "vitest";
import { compareRow, diagnose, parseBillsCsv, renderReport, summarize, type BillInput } from "./billComparison";
import { lookupMillage } from "@/lib/millage/lookup";

const header = "parcel_id,sale_price,sale_date,actual_2025_bill,bill_has_exemption,notes";
const atlanta = lookupMillage("05")!; // 40.909 mills
const facts = (assessed: number | null) => ({ address: "1 TEST ST", taxDistrict: "05", assessedForBillYear: assessed });
const input = (over: Partial<BillInput> = {}): BillInput => ({
  parcelId: "14 000000000001", salePrice: 300000, saleDate: "2024-05-01", actualBill: 4909.08, hasExemption: false, notes: "", ...over,
});

describe("parseBillsCsv", () => {
  it("reads rows, money formats, quoted notes, comments and blank lines", () => {
    const { rows, errors } = parseBillsCsv(`# comment\n${header}\n\n14 007700060649,"$300,000",2024-05-01,"$4,909.08",no,"flip, then rental"\n`);
    expect(errors).toEqual([]);
    expect(rows).toEqual([{ parcelId: "14 007700060649", salePrice: 300000, saleDate: "2024-05-01", actualBill: 4909.08, hasExemption: false, notes: "flip, then rental" }]);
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
});

describe("compareRow", () => {
  it("predicts from the price and from the county value, with signed errors", () => {
    const r = compareRow(input({ actualBill: 4500 }), facts(100000), atlanta);
    expect(r.status).toBe("compared");
    expect(r.predictedFromPrice).toBe(4909.08);
    expect(r.errorFromPrice).toBeCloseTo((4909.08 - 4500) / 4500, 6);
    expect(r.predictedFromCountyValue).toBe(4090.9);
    expect(r.errorFromCountyValue).toBeCloseTo((4090.9 - 4500) / 4500, 6);
    expect(r.countyValueVsPrice).toBeCloseTo(100000 / 120000, 6);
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
    Array.from({ length: n }, (_, i) => compareRow(input({ actualBill: actual(i) }), facts(county), atlanta));

  it("computes mean error, share within 10% and median", () => {
    const s = summarize([
      compareRow(input({ actualBill: 4909.08 }), facts(120000), atlanta), // 0%
      compareRow(input({ actualBill: 4909.08 / 1.2 }), facts(120000), atlanta), // +20%
    ]);
    expect(s.fromPrice?.n).toBe(2);
    expect(s.fromPrice?.mape).toBeCloseTo(0.1, 6);
    expect(s.fromPrice?.withinTarget).toBe(0.5);
    expect(s.fromPrice?.medianError).toBeCloseTo(0.1, 6);
  });
  it("says to wait when there are fewer than 10 scored rows", () => {
    expect(diagnose(summarize(rows(3, () => 4909.08, 120000)))).toMatch(/Only 3/);
  });
  it("blames reassessment when the county value fits but the price does not", () => {
    // Actual bills equal tax on county value (96,000 assessed), price method over-predicts by ~25%.
    const actual = (96000 * 40.909) / 1000;
    expect(diagnose(summarize(rows(10, () => actual, 96000)))).toMatch(/not yet reassessing/);
  });
  it("blames the rates when even the county value misses", () => {
    expect(diagnose(summarize(rows(10, () => 9000, 96000)))).toMatch(/Suspect the rates/);
  });
});

describe("renderReport", () => {
  it("includes the summary, the control method and each row", () => {
    const report = renderReport([compareRow(input(), facts(120000), atlanta), compareRow(input({ parcelId: "bad" }), null, null)], "2026-12-11T00:00:00Z");
    expect(report).toMatch(/Method A/);
    expect(report).toMatch(/Method B/);
    expect(report).toMatch(/14 000000000001/);
    expect(report).toMatch(/no-parcel/);
  });
});
