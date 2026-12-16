import { z } from "zod";
import { taxFromAssessedValue, type MillageResult } from "@/lib/millage/lookup";
import type { Parcel } from "@/lib/parcel/schema";
import { ASSESSMENT_RATIO } from "@/lib/tax/rules/georgia";
import { estimateTax } from "@/lib/tax/worker";

/** The year of the real bills being compared. */
export const BILL_YEAR = 2025;
/** Plan target: predicted post-purchase tax within +/-10% of the actual bill for most parcels. */
export const TARGET_WITHIN = 0.1;

export const BillInputSchema = z.object({
  parcelId: z.string().min(1),
  salePrice: z.number().positive(),
  saleDate: z.string(),
  /** Sum of the 2025 TAX lines on the real bill (county, schools, city, bonds). Fees are left out. */
  actualTax: z.number().positive(),
  /** True if the real bill included a homestead or other exemption. We predict a rental (no exemption), so these are left out of the stats. */
  hasExemption: z.boolean(),
  notes: z.string(),
});
export type BillInput = z.infer<typeof BillInputSchema>;

/** Minimal CSV reader: commas, "double quoted" fields, blank lines and # comments ignored. */
function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      out.push(cur.trim());
      cur = "";
    } else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

const money = (s: string) => Number(s.replace(/[$,\s]/g, ""));

export const CSV_HEADER = ["parcel_id", "sale_price", "sale_date", "actual_2025_tax", "bill_has_exemption", "notes"];

export function parseBillsCsv(text: string): { rows: BillInput[]; errors: string[] } {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"));
  const errors: string[] = [];
  if (lines.length === 0) return { rows: [], errors: ["The CSV has no rows."] };
  const header = splitCsvLine(lines[0]).map((h) => h.toLowerCase());
  if (header.includes("actual_2025_bill") && !header.includes("actual_2025_tax")) {
    return { rows: [], errors: ['Rename the column "actual_2025_bill" to "actual_2025_tax". It must hold the sum of the tax lines only, with no fees.'] };
  }
  const missing = CSV_HEADER.filter((h) => !header.includes(h));
  if (missing.length) return { rows: [], errors: [`Missing column(s): ${missing.join(", ")}`] };
  const col = (cells: string[], name: string) => cells[header.indexOf(name)] ?? "";

  const rows: BillInput[] = [];
  lines.slice(1).forEach((line, i) => {
    const cells = splitCsvLine(line);
    const exemption = col(cells, "bill_has_exemption").toLowerCase();
    const parsed = BillInputSchema.safeParse({
      parcelId: col(cells, "parcel_id"),
      salePrice: money(col(cells, "sale_price")),
      saleDate: col(cells, "sale_date"),
      actualTax: money(col(cells, "actual_2025_tax")),
      hasExemption: ["yes", "y", "true"].includes(exemption),
      notes: col(cells, "notes"),
    });
    if (!["yes", "y", "true", "no", "n", "false"].includes(exemption)) {
      errors.push(`Row ${i + 2}: bill_has_exemption must be yes or no (got "${exemption}").`);
    } else if (!parsed.success) {
      errors.push(`Row ${i + 2}: ${parsed.error.issues.map((x) => `${x.path.join(".")} ${x.message}`).join("; ")}`);
    } else rows.push(parsed.data);
  });
  return { rows, errors };
}

/** What we learned about the parcel from the county (looked up by the script, passed in so this stays testable). */
export type ParcelFacts = {
  address: string;
  taxDistrict: string | null;
  /** County assessed value for BILL_YEAR (before exemptions), if the value table has it. Used ONLY by control Method B. */
  assessedForBillYear: number | null;
  /**
   * The county's values for the year the home was SOLD, which is what the seller's value looked like when the home was
   * listed. Method A gives these to the tax worker. They must not come from BILL_YEAR (that would leak the answer).
   */
  valuesAtSale: { taxYear: number; assessedValue: number; appraisedValue: number } | null;
  exemptionCode: string | null;
};

export type RowStatus = "compared" | "left-out-exemption" | "no-parcel" | "no-rate" | "lookup-failed";

export type RowResult = {
  input: BillInput;
  status: RowStatus;
  message?: string;
  address?: string;
  taxDistrict?: string | null;
  /** The millage compared against the county bill: all-in, or county + school only when the city bills separately. */
  mills?: number;
  /** True when the city's own tax is not on the county bill, so only county + school millage was used. */
  countySchoolOnly?: boolean;
  /** Method A: what the product tells an investor to underwrite, the tax worker's HIGH figure (county-bill part only). */
  predictedHigh?: number;
  /** The tax worker's LOW figure (county-bill part only). Null when the county value at sale was unknown. */
  predictedLow?: number | null;
  /** Did the real tax fall inside the predicted low-high range? Null when there is no low figure. */
  insideRange?: boolean | null;
  /** Method B (control only, never an input to A): the county's own 2025 assessed value times the rate. Isolates the rate from reassessment. */
  predictedFromCountyValue?: number | null;
  /** (predicted - actual) / actual. Positive = we over-predicted. */
  errorHigh?: number;
  errorFromCountyValue?: number | null;
  /** County 2025 assessed value divided by 40% of the sale price. Below 1 means the county had not caught up to the price. */
  countyValueVsPrice?: number | null;
};

const err = (predicted: number, actual: number) => (predicted - actual) / actual;

const COUNTY_URL = "https://gismaps.fultoncountyga.gov/arcgispub/rest/services/OpenData/Tax_Parcels/MapServer/0";

/** A parcel as it looked when the home was listed: the county values for the sale year, nothing from the bill year. */
function parcelAtSale(input: BillInput, facts: ParcelFacts): Parcel {
  const v = facts.valuesAtSale;
  return {
    parcelId: input.parcelId,
    taxYear: null,
    address: facts.address,
    owner: null,
    taxDistrict: facts.taxDistrict,
    assessedValue: v?.assessedValue ?? null,
    appraisedValue: v?.appraisedValue ?? null,
    livingUnits: null,
    propertyClass: null,
    landUseCode: null,
    exemptionCode: facts.exemptionCode,
    landAcres: null,
    valueTaxYear: v?.taxYear ?? null,
    valueHistory: [],
    valuesSourceUrl: null,
    sourceUrl: COUNTY_URL,
    retrievedAt: "2026-01-01T00:00:00.000Z",
  };
}

export function compareRow(input: BillInput, facts: ParcelFacts | null, millage: MillageResult | null): RowResult {
  if (!facts) return { input, status: "no-parcel", message: "Parcel ID not found in the county layer." };
  const base = { input, address: facts.address, taxDistrict: facts.taxDistrict };
  if (!millage) {
    return { ...base, status: "no-rate", message: `No millage for district ${facts.taxDistrict ?? "(unknown)"}.` };
  }
  // Method A: the real tax worker, fed only what was known at listing time (sale price and the sale-year county value).
  const estimate = estimateTax(parcelAtSale(input, facts), input.salePrice, millage);
  if (estimate.countyBillHigh === null) {
    return { ...base, status: "no-rate", message: estimate.unavailableReason ?? "The tax worker gave no estimate." };
  }
  const predictedHigh = estimate.countyBillHigh;
  const predictedLow = estimate.countyBillLow;
  // Method B: control. Uses the 2025 value and is never an input to Method A.
  const predictedFromCountyValue =
    facts.assessedForBillYear === null ? null : taxFromAssessedValue(facts.assessedForBillYear, millage.countyBillMills);
  const countySchoolOnly = !millage.localTaxOnCountyBill;
  return {
    ...base,
    status: input.hasExemption ? "left-out-exemption" : "compared",
    message: input.hasExemption
      ? "Real bill had an exemption; we predict none, so this row is not scored."
      : countySchoolOnly
        ? `${millage.jurisdiction} bills its own city tax, so only county and school millage were compared.`
        : undefined,
    mills: millage.countyBillMills,
    countySchoolOnly,
    predictedHigh,
    predictedLow,
    insideRange: predictedLow === null ? null : input.actualTax >= Math.min(predictedLow, predictedHigh) - 0.005 && input.actualTax <= Math.max(predictedLow, predictedHigh) + 0.005,
    predictedFromCountyValue,
    errorHigh: err(predictedHigh, input.actualTax),
    errorFromCountyValue: predictedFromCountyValue === null ? null : err(predictedFromCountyValue, input.actualTax),
    countyValueVsPrice:
      facts.assessedForBillYear === null ? null : facts.assessedForBillYear / (input.salePrice * ASSESSMENT_RATIO),
  };
}

export type MethodStats = { n: number; mape: number; withinTarget: number; medianError: number; /** Average signed error: positive means we lean high. */ bias: number };

function stats(errors: number[]): MethodStats | null {
  if (errors.length === 0) return null;
  const abs = errors.map(Math.abs);
  const sorted = [...errors].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return {
    n: errors.length,
    mape: abs.reduce((s, x) => s + x, 0) / abs.length,
    bias: errors.reduce((s, x) => s + x, 0) / errors.length,
    withinTarget: abs.filter((x) => x <= TARGET_WITHIN).length / abs.length,
    medianError: sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2,
  };
}

export function summarize(results: RowResult[]) {
  const scored = results.filter((r) => r.status === "compared");
  return {
    total: results.length,
    scored: scored.length,
    leftOut: results.length - scored.length,
    fromPrice: stats(scored.map((r) => r.errorHigh as number)),
    /** Share of scored rows whose real tax fell inside the predicted low-high range (rows without a low figure are skipped). */
    insideRange: (() => {
      const known = scored.filter((r) => r.insideRange !== null && r.insideRange !== undefined);
      return known.length === 0 ? null : { n: known.length, share: known.filter((r) => r.insideRange).length / known.length };
    })(),
    fromCountyValue: stats(scored.flatMap((r) => (r.errorFromCountyValue == null ? [] : [r.errorFromCountyValue]))),
  };
}

/**
 * The assessor gap: how far the county's own value sat from what the sale price implies (40% of the price).
 * ratio = county value / (40% of price). Below 1.00 means the county had not caught up to the price when the bill was issued.
 * This is a diagnostic. The product spec sets no target for it.
 */
export function assessorGap(results: RowResult[]) {
  const ratios = results
    .filter((r) => r.status === "compared" && r.countyValueVsPrice != null)
    .map((r) => r.countyValueVsPrice as number)
    .sort((a, b) => a - b);
  if (ratios.length === 0) return null;
  const mid = Math.floor(ratios.length / 2);
  const median = ratios.length % 2 ? ratios[mid] : (ratios[mid - 1] + ratios[mid]) / 2;
  return {
    n: ratios.length,
    medianRatio: median,
    /** Average of (1 - ratio): positive means the county was, on average, below the price-implied value. */
    meanGap: ratios.reduce((s, x) => s + (1 - x), 0) / ratios.length,
    shareBelowPrice: ratios.filter((x) => x < 1).length / ratios.length,
  };
}

/** Rows that were read but not scored, with the reason, for the "excluded parcels" list. */
export function excludedRows(results: RowResult[]): { parcelId: string; reason: string }[] {
  return results
    .filter((r) => r.status !== "compared")
    .map((r) => ({
      parcelId: r.input.parcelId,
      reason: r.status === "left-out-exemption" ? "The real bill shows an exemption; the product predicts a rental with none." : (r.message ?? r.status),
    }));
}

/** The Day 2 numbers, frozen in evals/bill-comparison/day2-baseline.json, so the report can show them next to today's. */
export type Day2Baseline = {
  label: string;
  parcels: number;
  A: { mape: number; bias: number; within: number; median: number };
  B: { mape: number; bias: number; within: number };
  insideRange: number;
  insideRangeN: number;
  countyValueVsPrice: { parcelId: string; ratio: number }[];
};

const pct = (x: number) => `${x >= 0 ? "+" : ""}${(x * 100).toFixed(1)}%`;
const usd = (x: number) => `$${Math.round(x).toLocaleString("en-US")}`;

export function diagnose(s: ReturnType<typeof summarize>): string {
  if (s.scored === 0) return "No scored rows yet. Add real bills to bills.csv and run again.";
  if (s.scored < 10) return `Only ${s.scored} scored row(s). The plan calls for 10, so treat this as a first look, not a result.`;
  const price = s.fromPrice, county = s.fromCountyValue;
  if (!price || !county) return "The county's 2025 value was missing for too many rows to diagnose.";
  if (county.withinTarget >= 0.8 && price.withinTarget < 0.8) {
    return "The tax rates are fine (predictions from the county's own value are close), but predictions from the sale price miss. The gap is the county not yet reassessing to the sale price, so show a range, not a single number.";
  }
  if (county.withinTarget < 0.8) {
    return "Even with the county's own assessed value the predictions miss. Suspect the rates: check the Fairburn, Atlanta-schools and special-district items in src/lib/millage/README.md, starting with the rows with the biggest error.";
  }
  return "Both methods are within target for most rows.";
}

function baselineSection(s: ReturnType<typeof summarize>, gap: ReturnType<typeof assessorGap>, b: Day2Baseline): string {
  const f = (x: number | undefined, kind: "pct" | "signed") => (x === undefined ? "n/a" : kind === "pct" ? `${(x * 100).toFixed(1)}%` : pct(x));
  const bRatios = b.countyValueVsPrice.map((r) => r.ratio).sort((x, y) => x - y);
  const bMid = Math.floor(bRatios.length / 2);
  const bMedian = bRatios.length % 2 ? bRatios[bMid] : (bRatios[bMid - 1] + bRatios[bMid]) / 2;
  const insideNow = s.insideRange ? `${(s.insideRange.share * 100).toFixed(0)}%` : "n/a";
  return `## Day 2 next to today

Day 2 is the committed report from the first 10-parcel run (${b.label}). Today is this run. If the two columns differ on the same parcels, the cause is a code change or a county data update since Day 2, not a change to any rule, rate or default made to improve a score.

| Measure | Day 2 (${b.parcels} parcels) | Today (${s.scored} parcels) |
| --- | --- | --- |
| Mean absolute error, A | ${f(b.A.mape, "pct")} | ${f(s.fromPrice?.mape, "pct")} |
| Bias, A (+ = we lean high) | ${f(b.A.bias, "signed")} | ${f(s.fromPrice?.bias, "signed")} |
| Within ±${TARGET_WITHIN * 100}%, A | ${(b.A.within * 100).toFixed(0)}% | ${s.fromPrice ? `${(s.fromPrice.withinTarget * 100).toFixed(0)}%` : "n/a"} |
| Real tax inside A's range | ${(b.insideRange * 100).toFixed(0)}% | ${insideNow} |
| Mean absolute error, B (control) | ${f(b.B.mape, "pct")} | ${f(s.fromCountyValue?.mape, "pct")} |
| Median county value vs price (assessor gap) | ${bMedian.toFixed(2)} | ${gap ? gap.medianRatio.toFixed(2) : "n/a"} |

`;
}

export function renderReport(results: RowResult[], generatedAt: string, baseline?: Day2Baseline): string {
  const s = summarize(results);
  const gap = assessorGap(results);
  const excluded = excludedRows(results);
  const line = (label: string, m: MethodStats | null) =>
    m
      ? `| ${label} | ${m.n} | ${(m.mape * 100).toFixed(1)}% | ${pct(m.bias)} | ${(m.withinTarget * 100).toFixed(0)}% | ${pct(m.medianError)} |`
      : `| ${label} | 0 | n/a | n/a | n/a | n/a |`;
  const rows = results
    .map((r) => {
      const i = r.input;
      if (r.status !== "compared" && r.status !== "left-out-exemption") {
        return `| ${i.parcelId} | ${r.status} | | | ${usd(i.actualTax)} | | | | | | ${r.message ?? ""} |`;
      }
      const range =
        r.predictedLow == null || r.predictedHigh === undefined
          ? "n/a"
          : `${usd(Math.min(r.predictedLow, r.predictedHigh))} to ${usd(Math.max(r.predictedLow, r.predictedHigh))}`;
      const inside = r.insideRange == null ? "n/a" : r.insideRange ? "yes" : "no";
      const basis = r.countySchoolOnly ? "county + school only" : "all-in";
      return `| ${i.parcelId} | ${r.status === "compared" ? "scored" : "not scored (exemption)"} | ${r.address} (${r.taxDistrict}) | ${r.mills?.toFixed(3)} (${basis}) | ${usd(i.actualTax)} | ${usd(r.predictedHigh ?? 0)} (${pct(r.errorHigh ?? 0)}) | ${range} | ${inside} | ${r.predictedFromCountyValue == null ? "n/a" : `${usd(r.predictedFromCountyValue)} (${pct(r.errorFromCountyValue ?? 0)})`} | ${r.countyValueVsPrice == null ? "n/a" : r.countyValueVsPrice.toFixed(2)} | ${i.notes}${r.message ? ` ${r.message}` : ""} |`;
    })
    .join("\n");
  const inside = s.insideRange ? `${(s.insideRange.share * 100).toFixed(0)}% (${s.insideRange.n} rows)` : "n/a";
  return `# Tax bill comparison: predicted vs actual ${BILL_YEAR} tax

Generated ${generatedAt}. Target from the plan: predicted tax within ±${TARGET_WITHIN * 100}% of the actual tax for most parcels.

**Actual tax** is the sum of the real bill's tax lines (county, schools, city, bonds). Fees such as Atlanta's solid waste charge are left out.

**Method A (what the product does):** the tax worker (\`estimateTax\`) given only what an investor knows at listing time: the sale price and the county's value for the sale year. We compare its HIGH figure, the one the product says to underwrite. For cities that bill their own city tax, only county and school millage are compared, and those rows are labelled "county + school only".
**Method B (control, never an input to A):** the county's own ${BILL_YEAR} assessed value × the same millage. It removes the question of whether the county reassessed to the sale price, so it tests the millage table on its own.

| Method | Parcels scored | Mean absolute error | Bias (+ = we lean high) | Within ±${TARGET_WITHIN * 100}% | Median error |
| --- | --- | --- | --- | --- | --- |
${line("A: tax worker, high", s.fromPrice)}
${line("B: from county value (control)", s.fromCountyValue)}

Real tax inside A's low-high range: ${inside}.

${s.total} rows read; ${s.scored} scored; ${s.leftOut} not scored.

**Reading this:** ${diagnose(s)}

${s.scored < 30 ? `**Sample size:** ${s.scored} scored parcels. The plan calls 10 a smoke test and 30 the baseline, so this is ${s.scored < 10 ? "below even a smoke test" : "a smoke test, not the baseline"}.` : "**Sample size:** 30 or more scored parcels, the plan's baseline."}

**Assessor gap** (county value vs 40% of price): ${gap ? `median ratio ${gap.medianRatio.toFixed(2)}, on average ${(gap.meanGap * 100).toFixed(1)}% below the price-implied value, ${(gap.shareBelowPrice * 100).toFixed(0)}% of parcels below 1.00 (${gap.n} parcels).` : "n/a"}

${baseline ? baselineSection(s, gap, baseline) : ""}
## Excluded parcels

${excluded.length === 0 ? "None. Every row was scored." : excluded.map((e) => `- ${e.parcelId}: ${e.reason}`).join("\n")}

## Rows

"County value vs price" is the county's ${BILL_YEAR} assessed value divided by 40% of the sale price. Below 1.00 means the county had not caught up to the sale price.

| Parcel | Status | Address (district) | Mills | Actual tax | A: high (error) | A: range | Inside range? | B: county value (error) | County value vs price | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
${rows}

Sources: bills entered by hand from the Fulton County Tax Commissioner's tax bill search; assessed values from the county's value-history table; rates from src/lib/millage/data.ts.
`;
}
