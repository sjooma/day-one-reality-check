/**
 * Compares predicted property tax with real bills you collected.
 *
 *   npm run compare-bills                       # uses evals/bill-comparison/bills.csv
 *   npm run compare-bills -- path/to/other.csv
 *
 * Writes evals/bill-comparison/report.md. Needs internet (it asks the county for each parcel).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { BILL_YEAR, compareRow, parseBillsCsv, renderReport, summarize, diagnose, type ParcelFacts, type RowResult } from "@/lib/eval/billComparison";
import { lookupMillage } from "@/lib/millage/lookup";
import { lookupParcels } from "@/lib/parcel/lookup";

const csvPath = process.argv[2] ?? "evals/bill-comparison/bills.csv";
const reportPath = "evals/bill-comparison/report.md";

async function main() {
  const { rows, errors } = parseBillsCsv(readFileSync(csvPath, "utf8"));
  if (errors.length) {
    console.error(`Problems in ${csvPath}:\n- ${errors.join("\n- ")}`);
    if (rows.length === 0) process.exit(1);
    console.error("Continuing with the rows that were valid.\n");
  }

  const results: RowResult[] = [];
  for (const input of rows) {
    try {
      const { parcels } = await lookupParcels(input.parcelId);
      const parcel = parcels[0] ?? null;
      // The value on the books in the year of the sale is what the seller's value looked like at listing time.
      const saleYear = Number(input.saleDate.slice(0, 4));
      const atSale = parcel?.valueHistory.find((v) => v.taxYear === saleYear) ?? null;
      const facts: ParcelFacts | null = parcel && {
        address: parcel.address,
        taxDistrict: parcel.taxDistrict,
        assessedForBillYear: parcel.valueHistory.find((v) => v.taxYear === BILL_YEAR)?.assessedValue ?? null,
        valuesAtSale: atSale && { taxYear: atSale.taxYear, assessedValue: atSale.assessedValue, appraisedValue: atSale.appraisedValue },
        exemptionCode: parcel.exemptionCode,
      };
      results.push(compareRow(input, facts, lookupMillage(parcel?.taxDistrict)));
    } catch (e) {
      results.push({ input, status: "lookup-failed", message: e instanceof Error ? e.message : String(e) });
    }
    console.log(`${input.parcelId}: ${results.at(-1)?.status}`);
  }

  writeFileSync(reportPath, renderReport(results, new Date().toISOString()));
  const s = summarize(results);
  console.log(`\n${s.scored} scored of ${s.total}. Report: ${reportPath}`);
  if (s.fromPrice) console.log(`A (tax worker, high): ${(s.fromPrice.withinTarget * 100).toFixed(0)}% within ±10%, mean abs error ${(s.fromPrice.mape * 100).toFixed(1)}%, bias ${(s.fromPrice.bias * 100).toFixed(1)}%`);
  if (s.insideRange) console.log(`Real tax inside A's range: ${(s.insideRange.share * 100).toFixed(0)}% of ${s.insideRange.n} rows`);
  if (s.fromCountyValue) console.log(`B (county value): ${(s.fromCountyValue.withinTarget * 100).toFixed(0)}% within ±10%, mean abs error ${(s.fromCountyValue.mape * 100).toFixed(1)}%`);
  console.log(diagnose(s));
}

main();
