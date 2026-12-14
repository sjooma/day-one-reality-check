import { z } from "zod";
import { taxAtPurchasePrice, taxFromAssessedValue, type MillageResult } from "@/lib/millage/lookup";
import { ASSESSMENT_RATIO } from "@/lib/tax/rules/georgia";

/** The year of the real bills being compared. */
export const BILL_YEAR = 2025;
/** Plan target: predicted post-purchase tax within +/-10% of the actual bill for most parcels. */
export const TARGET_WITHIN = 0.1;

export const BillInputSchema = z.object({
  parcelId: z.string().min(1),
  salePrice: z.number().positive(),
  saleDate: z.string(),
  actualBill: z.number().positive(),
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

export const CSV_HEADER = ["parcel_id", "sale_price", "sale_date", "actual_2025_bill", "bill_has_exemption", "notes"];

export function parseBillsCsv(text: string): { rows: BillInput[]; errors: string[] } {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"));
  const errors: string[] = [];
  if (lines.length === 0) return { rows: [], errors: ["The CSV has no rows."] };
  const header = splitCsvLine(lines[0]).map((h) => h.toLowerCase());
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
      actualBill: money(col(cells, "actual_2025_bill")),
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
  /** County assessed value for BILL_YEAR (before exemptions), if the value table has it. */
  assessedForBillYear: number | null;
};

export type RowStatus = "compared" | "left-out-exemption" | "no-parcel" | "no-rate" | "lookup-failed";

export type RowResult = {
  input: BillInput;
  status: RowStatus;
  message?: string;
  address?: string;
  taxDistrict?: string | null;
  mills?: number;
  /** Method A: what the product does. 40% of the sale price times the rate. */
  predictedFromPrice?: number;
  /** Method B: the county's own 2025 assessed value times the rate. Isolates the rate from reassessment. */
  predictedFromCountyValue?: number | null;
  /** (predicted - actual) / actual. Positive = we over-predicted. */
  errorFromPrice?: number;
  errorFromCountyValue?: number | null;
  /** County 2025 assessed value divided by 40% of the sale price. Below 1 means the county had not caught up to the price. */
  countyValueVsPrice?: number | null;
};

const err = (predicted: number, actual: number) => (predicted - actual) / actual;

export function compareRow(input: BillInput, facts: ParcelFacts | null, millage: MillageResult | null): RowResult {
  if (!facts) return { input, status: "no-parcel", message: "Parcel ID not found in the county layer." };
  const base = { input, address: facts.address, taxDistrict: facts.taxDistrict };
  if (!millage) {
    return { ...base, status: "no-rate", message: `No millage for district ${facts.taxDistrict ?? "(unknown)"}.` };
  }
  const predictedFromPrice = taxAtPurchasePrice(input.salePrice, millage.countyBillMills);
  const predictedFromCountyValue =
    facts.assessedForBillYear === null ? null : taxFromAssessedValue(facts.assessedForBillYear, millage.countyBillMills);
  return {
    ...base,
    status: input.hasExemption ? "left-out-exemption" : "compared",
    message: input.hasExemption ? "Real bill had an exemption; we predict none, so this row is not scored." : undefined,
    mills: millage.countyBillMills,
    predictedFromPrice,
    predictedFromCountyValue,
    errorFromPrice: err(predictedFromPrice, input.actualBill),
    errorFromCountyValue: predictedFromCountyValue === null ? null : err(predictedFromCountyValue, input.actualBill),
    countyValueVsPrice:
      facts.assessedForBillYear === null ? null : facts.assessedForBillYear / (input.salePrice * ASSESSMENT_RATIO),
  };
}

export type MethodStats = { n: number; mape: number; withinTarget: number; medianError: number };

function stats(errors: number[]): MethodStats | null {
  if (errors.length === 0) return null;
  const abs = errors.map(Math.abs);
  const sorted = [...errors].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return {
    n: errors.length,
    mape: abs.reduce((s, x) => s + x, 0) / abs.length,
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
    fromPrice: stats(scored.map((r) => r.errorFromPrice as number)),
    fromCountyValue: stats(scored.flatMap((r) => (r.errorFromCountyValue == null ? [] : [r.errorFromCountyValue]))),
  };
}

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

export function renderReport(results: RowResult[], generatedAt: string): string {
  const s = summarize(results);
  const line = (label: string, m: MethodStats | null) =>
    m
      ? `| ${label} | ${m.n} | ${(m.mape * 100).toFixed(1)}% | ${(m.withinTarget * 100).toFixed(0)}% | ${pct(m.medianError)} |`
      : `| ${label} | 0 | n/a | n/a | n/a |`;
  const rows = results
    .map((r) => {
      const i = r.input;
      if (r.status !== "compared" && r.status !== "left-out-exemption") {
        return `| ${i.parcelId} | ${r.status} | | | ${usd(i.actualBill)} | | | | ${r.message ?? ""} |`;
      }
      return `| ${i.parcelId} | ${r.status === "compared" ? "scored" : "not scored (exemption)"} | ${r.address} (${r.taxDistrict}) | ${r.mills?.toFixed(3)} | ${usd(i.actualBill)} | ${usd(r.predictedFromPrice ?? 0)} (${pct(r.errorFromPrice ?? 0)}) | ${r.predictedFromCountyValue == null ? "n/a" : `${usd(r.predictedFromCountyValue)} (${pct(r.errorFromCountyValue ?? 0)})`} | ${r.countyValueVsPrice == null ? "n/a" : r.countyValueVsPrice.toFixed(2)} | ${i.notes} |`;
    })
    .join("\n");
  return `# Tax bill comparison: predicted vs actual ${BILL_YEAR} bills

Generated ${generatedAt}. Target from the plan: predicted tax within ±${TARGET_WITHIN * 100}% of the actual bill for most parcels.

**Method A (what the product does):** 40% of the sale price × the district's ${BILL_YEAR} millage.
**Method B (control):** the county's own ${BILL_YEAR} assessed value × the same millage. It removes the question of whether the county reassessed to the sale price, so it tests the millage table on its own.

| Method | Parcels scored | Mean absolute error | Within ±${TARGET_WITHIN * 100}% | Median error (+ = we over-predict) |
| --- | --- | --- | --- | --- |
${line("A: from sale price", s.fromPrice)}
${line("B: from county value", s.fromCountyValue)}

${s.total} rows read; ${s.scored} scored; ${s.leftOut} not scored.

**Reading this:** ${diagnose(s)}

## Rows

"County value vs price" is the county's ${BILL_YEAR} assessed value divided by 40% of the sale price. Below 1.00 means the county had not caught up to the sale price.

| Parcel | Status | Address (district) | Mills | Actual bill | A: from price (error) | B: from county value (error) | County value vs price | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
${rows}

Sources: bills entered by hand from the Fulton County Tax Commissioner's tax bill search; assessed values from the county's value-history table; rates from src/lib/millage/data.ts.
`;
}
