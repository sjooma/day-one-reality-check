/**
 * The pieces of the full eval report (evals/REPORT.md): small, plain functions that read the saved results and the
 * hand-filled files, and a renderer that puts every metric next to its target from the product spec.
 *
 * Nothing here calls the network or a model. A metric with no data is "not measured", never a pass or a miss.
 * A metric the spec gives no target for says "no target in spec" instead of getting an invented one.
 */
import { assessorGap, excludedRows, summarize, TARGET_WITHIN, type Day2Baseline, type RowResult } from "./billComparison";
import { flattenFacts, formatFact, PLACEHOLDER } from "@/lib/memo/facts";
import { assumptionRows, caseTable, primarySourceId } from "@/lib/memo/view";
import type { WriterOutput } from "@/lib/memo/schema";
import type { Memo } from "@/lib/underwriting/memo";

export type Verdict = "PASS" | "MISS" | "NOT MEASURED" | "NO TARGET IN SPEC";

/** Targets from the product spec (the build plan's "How success is measured"). Each one is a number the report compares against. */
export const TARGETS = {
  /** "within +/-10% of the actual bill for most backtest parcels". "Most" is read as more than half. */
  taxMostShare: 0.5,
  /** "the rent range contains the real lease about 80% of the time". "About" is read as within 10 points either way. */
  rentShare: 0.8,
  rentTolerance: 0.1,
  /** "The critic catches 5 planted errors." */
  plantedErrors: 5,
  /** "100% of numbers carry a working source link." */
  trustShare: 1,
  /** "a memo in under 2 minutes". */
  maxSeconds: 120,
} as const;

// ---------- small maths ----------

export const median = (xs: number[]): number | null => {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
export const mean = (xs: number[]): number | null => (xs.length === 0 ? null : xs.reduce((a, b) => a + b, 0) / xs.length);

// ---------- rent calibration ----------

export type RentRow = { address: string; bedrooms: number; actualRent: number };

/** evals/investor-rents.csv: address, bedrooms, actual_rent. No tenant details: any other column is refused. */
export function parseRentsCsv(text: string): { rows: RentRow[]; errors: string[] } {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
  if (lines.length === 0) return { rows: [], errors: [] };
  const header = lines[0].split(",").map((h) => h.trim().toLowerCase());
  const want = ["address", "bedrooms", "actual_rent"];
  const extra = header.filter((h) => !want.includes(h));
  if (want.some((w) => !header.includes(w)) || extra.length) {
    return { rows: [], errors: [`The header must be exactly: ${want.join(", ")}. This file is refused so that no tenant details sneak in${extra.length ? ` (found: ${extra.join(", ")})` : ""}.`] };
  }
  const rows: RentRow[] = [];
  const errors: string[] = [];
  lines.slice(1).forEach((line, i) => {
    // The address may be quoted because it contains a comma.
    const cells = line.match(/("([^"]|"")*"|[^,]*)(,|$)/g)?.map((c) => c.replace(/,$/, "").trim().replace(/^"|"$/g, "").replace(/""/g, '"')) ?? [];
    const rec = Object.fromEntries(header.map((h, k) => [h, cells[k] ?? ""]));
    const bedrooms = Number(rec.bedrooms);
    const actualRent = Number(String(rec.actual_rent).replace(/[$,\s]/g, ""));
    if (!rec.address) errors.push(`Row ${i + 2}: no address.`);
    else if (!Number.isInteger(bedrooms) || bedrooms < 0 || bedrooms > 10) errors.push(`Row ${i + 2}: bedrooms must be a whole number.`);
    else if (!(actualRent > 0)) errors.push(`Row ${i + 2}: actual_rent must be a number above 0.`);
    else rows.push({ address: rec.address, bedrooms, actualRent });
  });
  return { rows, errors };
}

export type RentCheck = RentRow & { low: number | null; high: number | null; inside: boolean | null; problem?: string };

export function rentCalibration(checks: RentCheck[]) {
  const known = checks.filter((c) => c.inside !== null);
  if (known.length === 0) return null;
  return { n: known.length, inside: known.filter((c) => c.inside).length, share: known.filter((c) => c.inside).length / known.length, unscored: checks.length - known.length };
}

// ---------- investor review ----------

export const RUBRIC = [
  "Would you trust these numbers enough to use them?",
  "Would this memo change your offer or your decision?",
  "Is anything missing that you always check? (5 = nothing missing)",
  "Could you read it and decide in under 2 minutes?",
  "Could you verify the sources yourself?",
] as const;

export type ReviewScores = { investor: string; scores: number[]; comment: string };

/** evals/investor-review.md: a markdown table, one row per investor ("Investor A", "Investor B"...), five scores from 1 to 5, then a comment. */
export function parseReviewMd(text: string): { rows: ReviewScores[]; errors: string[] } {
  const rows: ReviewScores[] = [];
  const errors: string[] = [];
  for (const line of text.split(/\r?\n/)) {
    const t = line.trim();
    if (!t.startsWith("|")) continue;
    const cells = t.replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
    if (cells.length < 6 || /^-+$/.test(cells[0].replace(/[:\s]/g, "")) || !/^investor\b/i.test(cells[0]) || /^investor$/i.test(cells[0])) continue;
    const raw = cells.slice(1, 6);
    if (raw.every((c) => c === "")) continue; // a blank template row
    const scores = raw.map(Number);
    if (scores.some((n) => !Number.isFinite(n) || n < 1 || n > 5 || !Number.isInteger(n))) {
      errors.push(`${cells[0]}: scores must be whole numbers from 1 to 5 (got ${raw.join(", ")}).`);
      continue;
    }
    rows.push({ investor: cells[0], scores, comment: cells.slice(6).join(" | ") });
  }
  return { rows, errors };
}

export const reviewAverages = (rows: ReviewScores[]) => RUBRIC.map((_, q) => mean(rows.map((r) => r.scores[q])));

// ---------- speed and cost ----------

export type RunLog = { label: string; seconds: number; usd: number; calls: number; attempts?: number; source: string };

export function speedCost(runs: RunLog[]) {
  if (runs.length === 0) return null;
  const secs = runs.map((r) => r.seconds);
  return {
    n: runs.length,
    medianSeconds: median(secs) as number,
    slowestSeconds: Math.max(...secs),
    slowest: runs.reduce((a, b) => (b.seconds > a.seconds ? b : a)),
    averageUsd: mean(runs.map((r) => r.usd)) as number,
    allCostsLogged: runs.every((r) => r.usd > 0),
  };
}

// ---------- trust: does each number's source link work? ----------

/** `userInput` is true when every source of the number is something the user typed (the price): there is no outside page to check for it. */
export type SampleFigure = { memo: string; path: string; shown: string; urls: string[]; userInput?: boolean };
export type LinkResult = {
  ok: boolean;
  status: number | null;
  note?: string;
  /** Set only when a script was refused with a bot check (403) and a person confirmed in a browser that the page loads. Date as YYYY-MM-DD. */
  handCheckedOn?: string;
};
export type HandCheckedPage = { url: string; checkedOn: string; checkedBy: string };

/** Marks a refused (403) page as checked by hand, if a person listed it. Never covers 401, 404 or no answer: those are real failures. */
export function applyHandChecks(url: string, result: LinkResult, pages: HandCheckedPage[]): LinkResult {
  if (result.ok || result.status !== 403) return result;
  const hit = pages.find((p) => p.url === url);
  return hit ? { ...result, handCheckedOn: hit.checkedOn } : result;
}

const loadsOrChecked = (r: LinkResult | undefined) => !!r && (r.ok || !!r.handCheckedOn);
export type TrustData = {
  checkedAt: string;
  /** Where the check ran. A link behind a login or a key will show as broken from a reader's computer, which is the point. */
  ranFrom: string;
  memos: { name: string; address: string; passedReview: boolean; figures: number }[];
  figures: SampleFigure[];
  links: Record<string, LinkResult>;
};

/**
 * Every number a memo page shows, with the web pages its sources point to.
 * That is: each figure in the writer's text, each cell of the cases table, each assumption, and the headline price and maximum offer.
 */
export function sampleFigures(name: string, memo: Memo, writer: WriterOutput): SampleFigure[] {
  const facts = flattenFacts(memo);
  const paths = new Set<string>(["price", "maxOffer.price"]);
  const texts = [writer.verdict.text, ...writer.keyPoints, ...Object.values(writer.cases), ...writer.flags, ...writer.assumptions];
  for (const t of texts) for (const m of t.matchAll(PLACEHOLDER)) paths.add(m[1]);
  for (const row of caseTable(memo)) for (const c of row.cells) if (c) paths.add(c.path);
  for (const r of assumptionRows(memo)) paths.add(r.path);
  const out: SampleFigure[] = [];
  for (const path of paths) {
    const f = facts.get(path);
    if (!f) continue;
    const urls = [...new Set(f.sources.map((id) => memo.sources[id]?.url).filter((u): u is string => !!u))];
    // primarySourceId is what the page links to first; keep it in the list so the check covers exactly what a reader taps.
    const primary = primarySourceId(f.sources, memo.sources);
    const primaryUrl = primary ? memo.sources[primary]?.url : null;
    if (primaryUrl && !urls.includes(primaryUrl)) urls.unshift(primaryUrl);
    const userInput = f.sources.length > 0 && f.sources.every((id) => memo.sources[id]?.kind === "user input");
    out.push({ memo: name, path, shown: formatFact(path, f.value), urls, ...(userInput ? { userInput: true } : {}) });
  }
  return out;
}

export function trustStats(t: TrustData) {
  // The price a user types has no outside page, so it is left out of the count (and reported on its own line).
  const typed = t.figures.filter((f) => f.userInput);
  const counted = t.figures.filter((f) => !f.userInput);
  const total = counted.length;
  const withLink = counted.filter((f) => f.urls.length > 0);
  const working = withLink.filter((f) => f.urls.every((u) => t.links[u]?.ok));
  const workingWithHandChecks = withLink.filter((f) => f.urls.every((u) => loadsOrChecked(t.links[u])));
  const brokenUrls = Object.entries(t.links).filter(([, r]) => !loadsOrChecked(r));
  const handCheckedUrls = Object.entries(t.links).filter(([, r]) => !r.ok && !!r.handCheckedOn);
  const noLink = counted.filter((f) => f.urls.length === 0);
  return {
    total,
    typedExcluded: typed.length,
    /** Share working if the typed numbers were counted too (they can never have a web page). */
    shareWorkingWithTyped: t.figures.length === 0 ? 0 : workingWithHandChecks.length / t.figures.length,
    withLink: withLink.length,
    working: working.length,
    workingWithHandChecks: workingWithHandChecks.length,
    handCheckedUrls,
    noLink,
    brokenUrls,
    uniqueUrls: Object.keys(t.links).length,
    shareWorking: total === 0 ? 0 : working.length / total,
    shareWorkingWithHandChecks: total === 0 ? 0 : workingWithHandChecks.length / total,
  };
}

// ---------- the report ----------

export type CriticResult = { checkedAt: string; caught: number; total: number; falseAlarms: number; llmOwnCatches: number; llmSentenceCases: number; usd: number | null };
export type RentSection = { file: "missing" | "empty" | "read"; checks: RentCheck[]; errors: string[] };
export type ReviewSection = { file: "missing" | "empty" | "read"; rows: ReviewScores[]; errors: string[] };

export type ReportInputs = {
  generatedAt: string;
  summary?: string;
  tax: { results: RowResult[]; baseline?: Day2Baseline; csv: string; generatedAt: string } | null;
  rents: RentSection;
  critic: CriticResult | null;
  trust: TrustData | null;
  runs: RunLog[];
  review: ReviewSection;
  /** One line per sample memo that did not pass its own review, saying which check failed (from the saved sample runs). */
  sampleNotes?: string[];
};

const pctText = (x: number, digits = 0) => `${(x * 100).toFixed(digits)}%`;
const signed = (x: number) => `${x >= 0 ? "+" : ""}${(x * 100).toFixed(1)}%`;
const usd = (x: number) => `$${Math.round(x).toLocaleString("en-US")}`;
const usd4 = (x: number) => `$${x.toFixed(4)}`;
const esc = (s: string) => s.replace(/\|/g, "\\|");

type Line = { metric: string; result: string; target: string; verdict: Verdict };

/** The scorecard lines, one per metric, in the order of the spec's success list. */
export function scorecardLines(i: ReportInputs): Line[] {
  const L: Line[] = [];
  const NM = (metric: string, why: string, target: string): Line => ({ metric, result: why, target, verdict: "NOT MEASURED" });

  // Tax
  if (i.tax) {
    const s = summarize(i.tax.results);
    const gap = assessorGap(i.tax.results);
    const n = s.scored;
    const within = s.fromPrice;
    L.push({
      metric: `Tax: share within ±${TARGET_WITHIN * 100}% (${n} parcels)`,
      result: within ? `${pctText(within.withinTarget)} of ${within.n}` : "n/a",
      target: "Most parcels (read as more than half)",
      verdict: !within ? "NOT MEASURED" : within.withinTarget > TARGETS.taxMostShare ? "PASS" : "MISS",
    });
    L.push({ metric: "Tax: MAPE (mean absolute error)", result: within ? pctText(within.mape, 1) : "n/a", target: "None in spec", verdict: "NO TARGET IN SPEC" });
    L.push({ metric: "Tax: bias (+ = leans high)", result: within ? signed(within.bias) : "n/a", target: "None in spec", verdict: "NO TARGET IN SPEC" });
    L.push({ metric: "Tax: real tax inside the predicted range", result: s.insideRange ? `${pctText(s.insideRange.share)} of ${s.insideRange.n}` : "n/a", target: "None in spec", verdict: "NO TARGET IN SPEC" });
    L.push({ metric: "Tax: assessor gap (county value ÷ 40% of price, median)", result: gap ? `${gap.medianRatio.toFixed(2)} (${pctText(gap.shareBelowPrice)} of parcels below 1.00)` : "n/a", target: "None in spec", verdict: "NO TARGET IN SPEC" });
  } else {
    L.push(NM("Tax backtest", "no results file (run npm run compare-bills)", "Most parcels within ±10%"));
  }

  // Rent
  const rc = rentCalibration(i.rents.checks);
  if (rc) {
    const lo = TARGETS.rentShare - TARGETS.rentTolerance - 1e-9;
    const hi = TARGETS.rentShare + TARGETS.rentTolerance + 1e-9;
    L.push({
      metric: "Rent: real rents inside the app's range",
      result: `${pctText(rc.share)} (${rc.inside} of ${rc.n})`,
      target: `About 80% (read as 70% to 90%)`,
      verdict: rc.share >= lo && rc.share <= hi ? "PASS" : "MISS",
    });
  } else {
    L.push(NM("Rent: real rents inside the app's range", i.rents.file === "missing" ? "evals/investor-rents.csv does not exist yet" : "no usable rows in evals/investor-rents.csv", "About 80%"));
  }

  // Critic
  if (i.critic) {
    L.push({
      metric: "Critic: planted errors caught",
      result: `${i.critic.caught} of ${i.critic.total} (false alarms on the clean memo: ${i.critic.falseAlarms})`,
      target: `${TARGETS.plantedErrors} of ${TARGETS.plantedErrors}`,
      verdict: i.critic.total === TARGETS.plantedErrors && i.critic.caught === TARGETS.plantedErrors ? "PASS" : "MISS",
    });
  } else {
    L.push(NM("Critic: planted errors caught", "no results file (run npm run eval:critic)", "5 of 5"));
  }

  // Trust
  if (i.trust) {
    const t = trustStats(i.trust);
    L.push({
      metric: `Trust: numbers whose source links work (${i.trust.memos.length} memos)`,
      result: `${pctText(t.shareWorking, 1)} (${t.working} of ${t.total})`,
      target: "100%",
      verdict: t.total > 0 && t.working === t.total ? "PASS" : "MISS",
    });
  } else {
    L.push(NM("Trust: numbers whose source links work", "no results file (run npm run eval:samples, then npm run eval:links)", "100%"));
  }

  // Speed and cost
  const sc = speedCost(i.runs);
  if (sc) {
    L.push({ metric: `Speed: median run (${sc.n} logged runs)`, result: `${sc.medianSeconds.toFixed(1)} s`, target: "Under 2 minutes", verdict: sc.medianSeconds < TARGETS.maxSeconds ? "PASS" : "MISS" });
    L.push({ metric: "Speed: slowest run", result: `${sc.slowestSeconds.toFixed(1)} s`, target: "Under 2 minutes", verdict: sc.slowestSeconds < TARGETS.maxSeconds ? "PASS" : "MISS" });
    L.push({ metric: "Cost: average per memo", result: usd4(sc.averageUsd), target: "Cost per memo logged (no dollar target)", verdict: sc.allCostsLogged ? "PASS" : "MISS" });
  } else {
    L.push(NM("Speed and cost", "no logged runs", "Under 2 minutes; cost logged"));
  }

  // Investor review
  if (i.review.rows.length > 0) {
    const avg = reviewAverages(i.review.rows);
    const overall = mean(avg.filter((x): x is number => x !== null)) as number;
    L.push({ metric: `Investor review: average of all five questions (${i.review.rows.length} investors)`, result: `${overall.toFixed(1)} of 5`, target: "None in spec", verdict: "NO TARGET IN SPEC" });
  } else {
    L.push(NM("Investor review", i.review.file === "missing" ? "evals/investor-review.md does not exist yet" : "no scores filled in yet", "None in spec"));
  }
  return L;
}

function taxSection(i: ReportInputs): string {
  if (!i.tax) return "## Tax backtest\n\nNot measured: no results file. Run `npm run compare-bills`.\n";
  const { results, baseline } = i.tax;
  const s = summarize(results);
  const gap = assessorGap(results);
  const excluded = excludedRows(results);
  const usd0 = (x: number | undefined | null) => (x == null ? "n/a" : usd(x));
  const rows = results
    .map((r) => {
      const inp = r.input;
      if (r.status !== "compared" && r.status !== "left-out-exemption") return `| ${inp.parcelId} | not scored | | ${usd(inp.actualTax)} | | | | | ${esc(r.message ?? r.status)} |`;
      const range = r.predictedLow == null || r.predictedHigh === undefined ? "n/a" : `${usd(Math.min(r.predictedLow, r.predictedHigh))} to ${usd(Math.max(r.predictedLow, r.predictedHigh))}`;
      return `| ${inp.parcelId} | ${r.status === "compared" ? "scored" : "not scored"} | ${esc(`${r.address} (${r.taxDistrict})`)} | ${usd(inp.actualTax)} | ${usd0(r.predictedHigh)} (${signed(r.errorHigh ?? 0)}) | ${range} | ${r.insideRange == null ? "n/a" : r.insideRange ? "yes" : "no"} | ${r.countyValueVsPrice == null ? "n/a" : r.countyValueVsPrice.toFixed(2)} | ${esc(r.countySchoolOnly ? "County + school millage only (city bills separately)." : "")} |`;
    })
    .join("\n");
  const f = (x: number | undefined) => (x === undefined ? "n/a" : pctText(x, 1));
  const bRatios = baseline ? median(baseline.countyValueVsPrice.map((r) => r.ratio)) : null;
  const compare = baseline
    ? `### Day 2 next to today

Day 2 is the committed first run (${baseline.label}). A difference on the same parcels would come from a code change or a county data update, never from a rule, rate or default changed to improve a score.

| Measure | Day 2 (${baseline.parcels} parcels) | Today (${s.scored} parcels) |
| --- | --- | --- |
| Share within ±${TARGET_WITHIN * 100}% | ${pctText(baseline.A.within)} | ${s.fromPrice ? pctText(s.fromPrice.withinTarget) : "n/a"} |
| MAPE | ${f(baseline.A.mape)} | ${s.fromPrice ? f(s.fromPrice.mape) : "n/a"} |
| Bias (+ = leans high) | ${signed(baseline.A.bias)} | ${s.fromPrice ? signed(s.fromPrice.bias) : "n/a"} |
| Real tax inside the range | ${pctText(baseline.insideRange)} | ${s.insideRange ? pctText(s.insideRange.share) : "n/a"} |
| Assessor gap (median county value ÷ 40% of price) | ${bRatios === null ? "n/a" : bRatios.toFixed(2)} | ${gap ? gap.medianRatio.toFixed(2) : "n/a"} |
| Control (B: county's own value), MAPE | ${f(baseline.B.mape)} | ${s.fromCountyValue ? f(s.fromCountyValue.mape) : "n/a"} |

`
    : "";
  return `## Tax backtest

Predicted post-purchase tax (what the product tells an investor to underwrite: the tax worker's high figure, given only the sale price and the county's value for the sale year) against the real 2025 bill, from \`${i.tax.csv}\`. Bills were entered by hand from the Fulton County Tax Commissioner's bill search. Generated ${i.tax.generatedAt}.

**Sample size:** ${s.scored} scored parcels of ${s.total} read. The plan calls 10 a smoke test and 30 the baseline${s.scored >= 30 ? "; this run reaches the baseline." : `, so this run is **not** the 30-parcel baseline.`}

${compare}### One row per parcel

"Assessor gap" is the county's 2025 assessed value divided by 40% of the sale price; below 1.00 means the county had not caught up to the price.

| Parcel | Status | Address (district) | Actual tax | Predicted high (error) | Predicted range | Inside range? | Assessor gap | Note |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
${rows}

### Excluded parcels

${excluded.length === 0 ? "None. Every row read was scored." : excluded.map((e) => `- ${e.parcelId}: ${e.reason}`).join("\n")}

Parcels that were never added to the file are not listed here because the report cannot know about them. ${s.total < 30 ? `The file holds ${s.total}; the plan's baseline needs 30.` : ""}
`;
}

function rentSection(i: ReportInputs): string {
  const rc = rentCalibration(i.rents.checks);
  if (!rc) {
    return `## Rent calibration\n\nNot measured: ${i.rents.file === "missing" ? "\`evals/investor-rents.csv\` does not exist yet. Copy \`evals/investor-rents.template.csv\`, add investors' real rents (address, bedrooms, actual rent; no tenant details), then run \`npm run eval:report\`." : "the file has no usable rows."}${i.rents.errors.length ? `\n\nProblems:\n${i.rents.errors.map((e) => `- ${e}`).join("\n")}` : ""}\n`;
  }
  const rows = i.rents.checks
    .map((c) => `| ${esc(c.address)} | ${c.bedrooms} | ${usd(c.actualRent)} | ${c.low == null ? "n/a" : `${usd(c.low)} to ${usd(c.high as number)}`} | ${c.inside === null ? esc(c.problem ?? "not scored") : c.inside ? "yes" : "no"} |`)
    .join("\n");
  return `## Rent calibration

The app's rent range (low to high, from HUD Small Area Fair Market Rent and the Census ACS median) against the real rent an investor reported for the same home. ${rc.inside} of ${rc.n} real rents fall inside the range (${pctText(rc.share)}).${rc.unscored ? ` ${rc.unscored} row(s) could not be scored.` : ""}

| Address | Bedrooms | Actual rent | App range | Inside? |
| --- | --- | --- | --- | --- |
${rows}
`;
}

function criticSection(i: ReportInputs): string {
  if (!i.critic) return "## Critic\n\nNot measured: no results file. Run `npm run eval:critic` (it calls the Anthropic API and costs money).\n";
  const c = i.critic;
  return `## Critic

The critic is run against 5 memos that each hide one planted error, and one clean memo. Run ${c.checkedAt}.

- Planted errors caught: **${c.caught} of ${c.total}** (code checks and the sentence-by-sentence model review together).
- The model review failed the planted sentence itself in ${c.llmOwnCatches} of ${c.llmSentenceCases} cases where the error sits in a sentence; the code checks caught the rest.
- False alarms on the clean memo: ${c.falseAlarms}.${c.usd === null ? "" : `\n- Cost of this run: ${usd4(c.usd)}.`}
`;
}

function trustSection(i: ReportInputs): string {
  if (!i.trust) return "## Trust\n\nNot measured: no results file. Run `npm run eval:samples` (paid) and then `npm run eval:links`.\n";
  const t = i.trust;
  const s = trustStats(t);
  const byMemo = t.memos
    .map((m) => {
      const fs = t.figures.filter((f) => f.memo === m.name && !f.userInput);
      const ok = fs.filter((f) => f.urls.length > 0 && f.urls.every((u) => loadsOrChecked(t.links[u]))).length;
      return `| ${esc(m.address)} | ${m.passedReview ? "passed" : "needed care"} | ${fs.length} | ${ok} | ${fs.filter((f) => f.urls.length === 0).length} |`;
    })
    .join("\n");
  const meaning = (r: LinkResult) =>
    r.status === 401 ? "needs a key or login, so a reader gets an error" : r.status === 403 ? "refused an automated request (often a bot challenge; not confirmed in a person's browser)" : (r.note ?? "did not answer");
  const affected = (u: string) => t.figures.filter((f) => f.urls.includes(u)).length;
  const broken = s.brokenUrls
    .sort(([a], [b]) => affected(b) - affected(a))
    .map(([u, r]) => `- ${r.status ?? "no answer"}, ${meaning(r)}; affects ${affected(u)} of ${s.total} numbers: ${u.length > 150 ? `${u.slice(0, 150)}…` : u}`)
    .join("\n");
  const noLinkKinds = [...new Set(s.noLink.map((f) => f.path))].sort();
  return `## Trust

Every number a memo page shows (the headline price and maximum offer, each figure in the writer's sentences, each cell of the cases table, each assumption) is traced to the web pages its sources point to. A number counts as having a **working source link** when it has at least one web page and every web page it points to loads. Checked ${t.checkedAt}, from: ${t.ranFrom}. A page "loads" if it answers with a success status when asked the way a reader's browser asks, with no keys or logins.

| Memo | Review | Numbers | With a working link | With no web page at all |
| --- | --- | --- | --- | --- |
${byMemo}

- Numbers checked: ${s.total}${s.typedExcluded ? ` (left out: ${s.typedExcluded} price(s) typed by the user, which have no outside page; counting them too, ${pctText(s.shareWorkingWithTyped, 1)} have a working link)` : ""}. With at least one web page: ${s.withLink}. With a working link: **${s.workingWithHandChecks}** (${pctText(s.shareWorkingWithHandChecks, 1)}).${s.handCheckedUrls.length ? ` Of those, ${s.workingWithHandChecks - s.working} depend on a page that refuses automated requests but that a person opened in a browser; counting only pages that load on their own, the figure is ${s.working} (${pctText(s.shareWorking, 1)}). Pages confirmed by hand: ${s.handCheckedUrls.map(([u, r]) => `${u} (${r.handCheckedOn})`).join("; ")}.` : ""}
- ${s.uniqueUrls} different web pages were requested.
${i.sampleNotes?.length ? `- Sample memos that ended with the review warning (the memo is shown with a visible warning, as designed): ${i.sampleNotes.join("; ")}.\n` : ""}
- ${s.noLink.length} number(s) point only at sources that have no web page (owner-set defaults, the user's own input, or the calculation itself). Their in-page "Sources" entry still shows where the value came from, but there is no outside page to open. ${noLinkKinds.length ? `Examples: ${noLinkKinds.slice(0, 8).map((p) => `\`${p}\``).join(", ")}${noLinkKinds.length > 8 ? ", …" : ""}.` : ""}
${s.brokenUrls.length ? `- Pages that did **not** load (most calculated numbers are built from several sources, so one broken page fails every number built from it):\n${broken.split("\n").map((l) => `  ${l}`).join("\n")}` : "- Every web page requested loaded."}
`;
}

function speedSection(i: ReportInputs): string {
  const sc = speedCost(i.runs);
  if (!sc) return "## Speed and cost\n\nNot measured: no logged runs.\n";
  const rows = [...i.runs].sort((a, b) => a.seconds - b.seconds).map((r) => `| ${esc(r.label)} | ${r.seconds.toFixed(1)} s | ${r.calls} | ${usd4(r.usd)} | ${esc(r.source)} |`).join("\n");
  return `## Speed and cost

From the cost line the app logs for every memo (model calls, tokens, dollars, seconds). Dollars are tokens × the price in \`src/lib/memo/usage.ts\`. Times are the model steps plus checking; the county, tax and rent lookups add about 2 more seconds.

- Median run: **${sc.medianSeconds.toFixed(1)} s**. Slowest: **${sc.slowestSeconds.toFixed(1)} s** (${esc(sc.slowest.label)}). Target: under 2 minutes (120 s).
- Average cost per memo: **${usd4(sc.averageUsd)}** over ${sc.n} logged runs.

| Run | Time | Model calls | Cost | Where it was logged |
| --- | --- | --- | --- | --- |
${rows}
`;
}

function reviewSection(i: ReportInputs): string {
  if (i.review.rows.length === 0) {
    return `## Investor review\n\nNot measured: ${i.review.file === "missing" ? "`evals/investor-review.md` does not exist yet. Copy `evals/investor-review.template.md`, fill in the scores from the three investors (\"Investor A\", \"Investor B\", \"Investor C\"; no names), then run `npm run eval:report`." : "no scores are filled in yet."}${i.review.errors.length ? `\n\nProblems:\n${i.review.errors.map((e) => `- ${e}`).join("\n")}` : ""}\n`;
  }
  const avg = reviewAverages(i.review.rows);
  const rows = RUBRIC.map((q, k) => `| ${esc(q)} | ${(avg[k] as number).toFixed(1)} | ${i.review.rows.map((r) => r.scores[k]).join(", ")} |`).join("\n");
  const comments = i.review.rows.filter((r) => r.comment).map((r) => `- ${r.investor}: ${r.comment}`).join("\n");
  return `## Investor review

Scores from ${i.review.rows.length} investors, 1 (worst) to 5 (best). The spec sets no number for these; the closest spec target is "test investors revise their offer or pass on some deals because of a flag", which is what the second question asks.

| Question | Average | Scores |
| --- | --- | --- |
${rows}

${comments ? `Comments:\n${comments}\n` : ""}`;
}

function limitations(i: ReportInputs): string {
  const L: string[] = [];
  const s = i.tax ? summarize(i.tax.results) : null;
  if (!s || s.scored < 30) L.push(`**The tax backtest is not yet the 30-parcel baseline.** It has ${s ? s.scored : 0} scored parcels. With so few, one parcel moves the share within ±10% by ${s && s.scored ? Math.round(100 / s.scored) : "10"} points, so treat every tax percentage as a first look.`);
  L.push("**The tax backtest uses hand-entered bills.** Each actual bill was read from the Tax Commissioner's bill search and the tax lines added up by hand; a typing slip would show up as a model error. Fees such as Atlanta's solid waste charge are left out by rule.");
  L.push("**The parcels were chosen, not sampled.** They are 2024 investor-style sales, mostly in Atlanta, Sandy Springs and Johns Creek, with no homestead exemption. The result says nothing about owner-occupied homes, other cities or other years. Parcels in cities that bill their own city tax (for example Alpharetta) are compared on county and school millage only.");
  L.push("**Method A reads the county value for the sale year.** That is a fair stand-in for what the seller's value looked like when the home was listed, but a real investor would be looking at the current year's value, which can differ.");
  L.push("**Open rate doubts remain** (Fairburn, Atlanta Public Schools boundaries, special-district levies; see `src/lib/millage/README.md`). The control (Method B) cannot separate a wrong rate from a wrong value when both are off.");
  L.push("**Rent calibration is tiny or missing.** A handful of real rents is not a calibration test: with 5 rents each one is 20 points. The app's range is built from two area statistics (HUD and Census), so it describes a typical home in the ZIP code, not a particular house.");
  L.push("**The critic's test is the author's own.** The five planted errors were written by the same team that wrote the checks, so catching all five shows the checks work on those cases, not on every error a writer could make. The model review is also not deterministic; a rerun can differ.");
  L.push("**The link check proves a page answers, not that it says what the memo claims.** It also runs from one computer on one day. Some sources have no web page (defaults, the calculation, the user's own input), which this metric counts against the 100% target rather than hiding.");
  L.push("**Speed and cost come from runs on a development computer and in a sandbox, not from production.** Real traffic on Vercel may be slower or faster. Dollar costs use the price in `src/lib/memo/usage.ts` as of its listed date.");
  L.push("**The investor review is a few people reading a few memos.** Even when filled in, three scores are an impression, not a measurement, and the investors were not blinded to the product's existence.");
  L.push("**No rule, rate or default was changed to improve any score in this report.** Where a number looks bad, it is shown as it is.");
  L.push("**More on what the agent cannot do, and what to fix next, is in `docs/LIMITATIONS-AND-NEXT-STEPS.md`.**");
  const A = [
    "**Fulton County only, single-family rentals only.** Other counties, multifamily, condos, flood risk and code violations are out of scope. A parcel the county layer cannot find, or a tax district with no rate in the table, stops the run with an error.",
    "**The tax figure is a range built on an assumption.** It assumes the county will reassess toward the sale price, which Georgia law allows but does not require in year one. The backtest shows the high figure leaning high (see the tax section), and the open rate doubts above can move the answer.",
    "**The rent range is an area figure, not the house.** It comes from HUD and Census statistics for the ZIP code. It cannot see condition, a renovated kitchen, a bad street or the actual lease, and it is a range of two sources, not a market comp.",
    "**Insurance, vacancy, repairs, capital expenses, management and the targets are starting assumptions.** The owner approved them as defaults; they are not measured for the property. The memo prints who set each one, and the user can only replace insurance with a quote.",
    "**The memo writer can still use wording the checks dislike.** The model never types a number, and a code check plus a model review read every sentence, but sentences can still fail. After three attempts the memo is shown with a visible warning, as designed. It is not advice, and the memo says so.",
    "**It depends on outside services.** The county, HUD, Census and the model provider can be slow, down or out of credit; the app shows what happened and what to try, but it cannot write a memo without them. The prepaid model credit and the daily memo cap (default 10) limit how many memos it can write.",
    "**The daily cap is only reliable with an Upstash database connected.** Without it the count lives in each server's memory and is approximate.",
    "**It never uses tenant, applicant or protected-class data and does not set rents.** That is a rule, so it will not answer questions about who might rent the home or what rent to charge.",
  ];
  return `## Limitations\n\n### Of this evaluation\n\n${L.map((x) => `- ${x}`).join("\n")}\n\n### Of the agent itself\n\n${A.map((x) => `- ${x}`).join("\n")}\n`;
}

export function renderFullReport(i: ReportInputs): string {
  const lines = scorecardLines(i);
  const count = (v: Verdict) => lines.filter((l) => l.verdict === v).length;
  const table = lines.map((l) => `| ${esc(l.metric)} | ${esc(l.result)} | ${esc(l.target)} | ${l.verdict} |`).join("\n");
  return `# Day-One Reality Check: eval report

Generated ${i.generatedAt}. Every metric below sits next to its target from the product spec ("How success is measured"). **PASS** and **MISS** are scored against a target the spec states. **NO TARGET IN SPEC** means the spec states none, so no pass or miss is invented. **NOT MEASURED** means the data is not in the repo yet; it is never counted as a pass.

${i.summary ? `${i.summary.trim()}\n\n` : ""}## Scorecard

${count("PASS")} pass, ${count("MISS")} miss, ${count("NOT MEASURED")} not measured, ${count("NO TARGET IN SPEC")} with no target in the spec.

| Metric | Result | Target (spec) | Verdict |
| --- | --- | --- | --- |
${table}

How the targets are read: "most parcels" is more than half; "about 80%" is 70% to 90%; "under 2 minutes" is under 120 seconds. These readings are the report's, stated here so they can be argued with.

${taxSection(i)}
${rentSection(i)}
${criticSection(i)}
${trustSection(i)}
${speedSection(i)}
${reviewSection(i)}
${limitations(i)}
## How to reproduce

\`\`\`bash
npm install
npm run compare-bills    # tax backtest (needs internet; free)
npm run eval:critic      # planted errors (needs ANTHROPIC_API_KEY; costs money)
npm run eval:samples     # writes 3 sample memos (needs ANTHROPIC_API_KEY, HUD_API_TOKEN, CENSUS_API_KEY; costs money)
npm run eval:links       # checks every source link in those memos (free)
npm run eval:report      # rebuilds this file (reads evals/investor-rents.csv and evals/investor-review.md if present)
\`\`\`
`;
}
