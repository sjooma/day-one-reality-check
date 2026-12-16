/**
 * Builds the full eval report, evals/REPORT.md, from the saved results and the hand-filled files. Spends no money.
 *
 *   npm run eval:report
 *
 * Reads (each is optional; a missing one shows as "not measured", never as a pass):
 *   evals/results/tax-backtest.json   from `npm run compare-bills`
 *   evals/results/critic.json         from `npm run eval:critic`
 *   evals/results/trust.json          from `npm run eval:links` (after `npm run eval:samples`)
 *   evals/results/runs.json           the log of timed, costed memo runs
 *   evals/investor-rents.csv          real rents: address, bedrooms, actual_rent (needs HUD_API_TOKEN and CENSUS_API_KEY to score)
 *   evals/investor-review.md          rubric scores from the investors
 *   evals/REPORT-summary.md           the owner's own few sentences, placed at the top
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { renderFullReport, parseRentsCsv, parseReviewMd, type CriticResult, type RentCheck, type ReportInputs, type RunLog, type TrustData } from "@/lib/eval/scorecard";
import type { Day2Baseline, RowResult } from "@/lib/eval/billComparison";
import { getRentEstimate } from "@/lib/rent/estimate";

const read = <T>(path: string): T | null => (existsSync(path) ? (JSON.parse(readFileSync(path, "utf8")) as T) : null);

async function rentChecks(): Promise<ReportInputs["rents"]> {
  const path = "evals/investor-rents.csv";
  if (!existsSync(path)) return { file: "missing", checks: [], errors: [] };
  const { rows, errors } = parseRentsCsv(readFileSync(path, "utf8"));
  if (rows.length === 0) return { file: "empty", checks: [], errors };
  const deps = { hudToken: process.env.HUD_API_TOKEN, censusKey: process.env.CENSUS_API_KEY };
  const checks: RentCheck[] = [];
  for (const r of rows) {
    const est = await getRentEstimate({ address: r.address, bedrooms: r.bedrooms }, deps);
    if (!est.ok) checks.push({ ...r, low: null, high: null, inside: null, problem: est.reason });
    else {
      const low = est.estimate.low.monthly;
      const high = est.estimate.high.monthly;
      checks.push({ ...r, low, high, inside: r.actualRent >= low && r.actualRent <= high });
    }
  }
  return { file: "read", checks, errors };
}

/** Which sample memos did not pass their own review, and why, read from the saved runs. */
function sampleNotes(): string[] {
  const dir = "evals/results/samples";
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .flatMap((f) => {
      const r = JSON.parse(readFileSync(`${dir}/${f}`, "utf8")) as { address: string; passed: boolean; attempts: number; failures: { check: string; where: string }[] };
      return r.passed ? [] : [`${r.address} (after ${r.attempts} attempts: ${[...new Set(r.failures.map((x) => `${x.check} in ${x.where}`))].join(", ")})`];
    });
}

async function main() {
  const tax = read<{ generatedAt: string; csv: string; rows: RowResult[] }>("evals/results/tax-backtest.json");
  const baseline = read<Day2Baseline>("evals/bill-comparison/day2-baseline.json") ?? undefined;
  const reviewPath = "evals/investor-review.md";
  const review: ReportInputs["review"] = existsSync(reviewPath)
    ? (() => {
        const p = parseReviewMd(readFileSync(reviewPath, "utf8"));
        return { file: p.rows.length ? ("read" as const) : ("empty" as const), rows: p.rows, errors: p.errors };
      })()
    : { file: "missing", rows: [], errors: [] };
  const inputs: ReportInputs = {
    generatedAt: new Date().toISOString(),
    summary: existsSync("evals/REPORT-summary.md") ? readFileSync("evals/REPORT-summary.md", "utf8") : undefined,
    tax: tax && { results: tax.rows, baseline, csv: tax.csv, generatedAt: tax.generatedAt },
    rents: await rentChecks(),
    critic: read<CriticResult>("evals/results/critic.json"),
    trust: read<TrustData>("evals/results/trust.json"),
    runs: read<RunLog[]>("evals/results/runs.json") ?? [],
    review,
    sampleNotes: sampleNotes(),
  };
  writeFileSync("evals/REPORT.md", renderFullReport(inputs));
  console.log("Wrote evals/REPORT.md");
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(2);
});
