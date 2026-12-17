import { describe, expect, it } from "vitest";
import type { RowResult } from "./billComparison";
import {
  applyHandChecks,
  mean,
  median,
  parseRentsCsv,
  parseReviewMd,
  rentCalibration,
  renderFullReport,
  reviewAverages,
  sampleFigures,
  scorecardLines,
  speedCost,
  trustStats,
  type ReportInputs,
  type TrustData,
} from "./scorecard";
import { baseMemo, controlWriter } from "@/lib/memo/fixtures/planted";

const empty: ReportInputs = {
  generatedAt: "2026-12-17T00:00:00.000Z",
  tax: null,
  rents: { file: "missing", checks: [], errors: [] },
  critic: null,
  trust: null,
  runs: [],
  review: { file: "missing", rows: [], errors: [] },
};

const row = (errorHigh: number, inside = true): RowResult => ({
  input: { parcelId: "11 000000000000", salePrice: 100000, saleDate: "2024-06-01", actualTax: 1000, hasExemption: false, notes: "" },
  status: "compared",
  address: "1 TEST ST",
  taxDistrict: "57",
  mills: 30,
  predictedHigh: 1000 * (1 + errorHigh),
  predictedLow: 900,
  insideRange: inside,
  predictedFromCountyValue: 1000,
  errorHigh,
  errorFromCountyValue: 0,
  countyValueVsPrice: 0.9,
});

const verdictOf = (i: ReportInputs, start: string) => scorecardLines(i).find((l) => l.metric.startsWith(start))?.verdict;

describe("small maths", () => {
  it("median and mean", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 2, 3])).toBe(2.5);
    expect(median([])).toBeNull();
    expect(mean([1, 2, 3])).toBe(2);
    expect(mean([])).toBeNull();
  });
});

describe("investor rents file", () => {
  it("reads address, bedrooms and rent, including a quoted address with a comma", () => {
    const { rows, errors } = parseRentsCsv('# note\naddress,bedrooms,actual_rent\n"1 A St, Atlanta, GA",3,"$2,100"\n2 B St,4,2600\n');
    expect(errors).toEqual([]);
    expect(rows).toEqual([
      { address: "1 A St, Atlanta, GA", bedrooms: 3, actualRent: 2100 },
      { address: "2 B St", bedrooms: 4, actualRent: 2600 },
    ]);
  });
  it("refuses any extra column, so tenant details cannot slip in", () => {
    const { rows, errors } = parseRentsCsv("address,bedrooms,actual_rent,tenant_name\n1 A St,3,2100,Someone\n");
    expect(rows).toEqual([]);
    expect(errors[0]).toMatch(/tenant_name/);
  });
  it("reports bad rows and keeps the good ones", () => {
    const { rows, errors } = parseRentsCsv("address,bedrooms,actual_rent\n1 A St,3,2100\n2 B St,x,2000\n3 C St,2,0\n");
    expect(rows).toHaveLength(1);
    expect(errors).toHaveLength(2);
  });
  it("calibration counts only scored rows", () => {
    const rc = rentCalibration([
      { address: "a", bedrooms: 3, actualRent: 2000, low: 1800, high: 2200, inside: true },
      { address: "b", bedrooms: 3, actualRent: 3000, low: 1800, high: 2200, inside: false },
      { address: "c", bedrooms: 3, actualRent: 2000, low: null, high: null, inside: null, problem: "no zip" },
    ]);
    expect(rc).toEqual({ n: 2, inside: 1, share: 0.5, unscored: 1 });
    expect(rentCalibration([])).toBeNull();
  });
});

describe("investor review file", () => {
  const md = `| Question | x |
| --- | --- |
| Investor | Trust | B | C | D | E | Comment |
| --- | --- | --- | --- | --- | --- | --- |
| Investor A | 4 | 3 | 2 | 5 | 4 | clear |
| Investor B | 5 | 5 | 4 | 5 | 4 | |
| Investor C |  |  |  |  |  |  |
| Investor D | 9 | 1 | 1 | 1 | 1 | typo |
`;
  it("reads filled rows, skips blank template rows, rejects out-of-range scores", () => {
    const { rows, errors } = parseReviewMd(md);
    expect(rows.map((r) => r.investor)).toEqual(["Investor A", "Investor B"]);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/Investor D/);
  });
  it("averages each question", () => {
    expect(reviewAverages(parseReviewMd(md).rows)).toEqual([4.5, 4, 3, 5, 4]);
  });
});

describe("speed and cost", () => {
  it("median, slowest and average cost", () => {
    const sc = speedCost([
      { label: "a", seconds: 20, usd: 0.2, calls: 3, source: "x" },
      { label: "b", seconds: 30, usd: 0.3, calls: 3, source: "x" },
      { label: "c", seconds: 90, usd: 0.4, calls: 5, source: "x" },
    ]);
    expect(sc?.medianSeconds).toBe(30);
    expect(sc?.slowestSeconds).toBe(90);
    expect(sc?.slowest.label).toBe("c");
    expect(sc?.averageUsd).toBeCloseTo(0.3);
    expect(speedCost([])).toBeNull();
  });
});

describe("trust figures and stats", () => {
  const figs = sampleFigures("t", baseMemo, controlWriter);
  it("lists the headline numbers, the cases table and the assumptions", () => {
    const paths = figs.map((f) => f.path);
    expect(paths).toContain("price");
    expect(paths).toContain("maxOffer.price");
    expect(paths.some((p) => p.startsWith("cases.base.results."))).toBe(true);
    expect(paths.some((p) => p.startsWith("assumptions."))).toBe(true);
    expect(new Set(paths).size).toBe(paths.length);
  });
  it("counts a number as working only if it has a web page and every page loads", () => {
    const t: TrustData = {
      checkedAt: "now",
      ranFrom: "test",
      memos: [{ name: "t", address: "1 TEST ST", passedReview: true, figures: 3 }],
      figures: [
        { memo: "t", path: "a", shown: "1", urls: ["https://ok.example/1"] },
        { memo: "t", path: "b", shown: "2", urls: ["https://ok.example/1", "https://bad.example/2"] },
        { memo: "t", path: "c", shown: "3", urls: [] },
      ],
      links: { "https://ok.example/1": { ok: true, status: 200 }, "https://bad.example/2": { ok: false, status: 401 } },
    };
    const s = trustStats(t);
    expect(s).toMatchObject({ total: 3, withLink: 2, working: 1, uniqueUrls: 2 });
    expect(s.noLink.map((f) => f.path)).toEqual(["c"]);
    expect(s.brokenUrls).toHaveLength(1);
    expect(s.shareWorking).toBeCloseTo(1 / 3);
  });
});

describe("pages checked by hand", () => {
  const pages = [{ url: "https://law.example/a", checkedOn: "2026-12-17", checkedBy: "owner" }];
  it("only a refused (403) page on the list is marked", () => {
    expect(applyHandChecks("https://law.example/a", { ok: false, status: 403 }, pages).handCheckedOn).toBe("2026-12-17");
    expect(applyHandChecks("https://law.example/b", { ok: false, status: 403 }, pages).handCheckedOn).toBeUndefined();
  });
  it("never covers a 401, a 404 or no answer", () => {
    for (const status of [401, 404, null]) expect(applyHandChecks("https://law.example/a", { ok: false, status }, pages).handCheckedOn).toBeUndefined();
  });
  it("reports the strict count and the count with hand checks separately", () => {
    const t: TrustData = {
      checkedAt: "now",
      ranFrom: "test",
      memos: [],
      figures: [
        { memo: "t", path: "a", shown: "1", urls: ["https://ok.example/1"] },
        { memo: "t", path: "b", shown: "2", urls: ["https://ok.example/1", "https://law.example/a"] },
        { memo: "t", path: "c", shown: "3", urls: ["https://bad.example/2"] },
      ],
      links: {
        "https://ok.example/1": { ok: true, status: 200 },
        "https://law.example/a": { ok: false, status: 403, handCheckedOn: "2026-12-17" },
        "https://bad.example/2": { ok: false, status: 401 },
      },
    };
    const s = trustStats(t);
    expect(s).toMatchObject({ working: 1, workingWithHandChecks: 2 });
    expect(s.brokenUrls.map(([u]) => u)).toEqual(["https://bad.example/2"]);
    expect(s.handCheckedUrls).toHaveLength(1);
  });
});

describe("the user's typed price", () => {
  it("is left out of the count and reported on its own line", () => {
    const t: TrustData = {
      checkedAt: "now",
      ranFrom: "test",
      memos: [{ name: "t", address: "1 TEST ST", passedReview: true, figures: 3 }],
      figures: [
        { memo: "t", path: "price", shown: "$1", urls: [], userInput: true },
        { memo: "t", path: "a", shown: "1", urls: ["https://ok.example/1"] },
        { memo: "t", path: "b", shown: "2", urls: ["https://ok.example/1"] },
      ],
      links: { "https://ok.example/1": { ok: true, status: 200 } },
    };
    const s = trustStats(t);
    expect(s).toMatchObject({ total: 2, working: 2, typedExcluded: 1 });
    expect(s.noLink).toHaveLength(0);
    expect(s.shareWorkingWithTyped).toBeCloseTo(2 / 3);
  });
  it("only counts a number as typed when every source is the user's", () => {
    const figs = sampleFigures("t", baseMemo, controlWriter);
    expect(figs.find((f) => f.path === "price")?.userInput).toBe(true);
    expect(figs.filter((f) => f.userInput).every((f) => f.urls.length === 0)).toBe(true);
    expect(figs.some((f) => f.path.startsWith("cases.base.results.") && f.userInput)).toBe(false);
  });
});

describe("scorecard verdicts", () => {
  it("never marks missing data as a pass or a miss", () => {
    const lines = scorecardLines(empty);
    expect(lines.every((l) => l.verdict === "NOT MEASURED")).toBe(true);
  });
  it("tax: 'most' means more than half, so exactly half is a miss", () => {
    const half = { ...empty, tax: { results: [row(0.05), row(0.5)], csv: "x.csv", generatedAt: "t" } };
    expect(verdictOf(half, "Tax: share within")).toBe("MISS");
    const most = { ...empty, tax: { results: [row(0.05), row(0.02), row(0.5)], csv: "x.csv", generatedAt: "t" } };
    expect(verdictOf(most, "Tax: share within")).toBe("PASS");
  });
  it("tax metrics without a spec target say so", () => {
    const i = { ...empty, tax: { results: [row(0.05)], csv: "x.csv", generatedAt: "t" } };
    for (const m of ["Tax: MAPE", "Tax: bias", "Tax: real tax inside", "Tax: assessor gap"]) expect(verdictOf(i, m)).toBe("NO TARGET IN SPEC");
  });
  it("critic needs all 5", () => {
    const base = { checkedAt: "t", total: 5, falseAlarms: 0, llmOwnCatches: 3, llmSentenceCases: 4, usd: 0.1 };
    expect(verdictOf({ ...empty, critic: { ...base, caught: 5 } }, "Critic")).toBe("PASS");
    expect(verdictOf({ ...empty, critic: { ...base, caught: 4 } }, "Critic")).toBe("MISS");
  });
  it("rent: about 80% means 70% to 90%", () => {
    const mk = (inside: boolean[]) =>
      ({ ...empty, rents: { file: "read" as const, errors: [], checks: inside.map((b, k) => ({ address: `a${k}`, bedrooms: 3, actualRent: 2000, low: 1, high: 2, inside: b })) } });
    expect(verdictOf(mk([true, true, true, true, false]), "Rent")).toBe("PASS"); // 80%
    expect(verdictOf(mk([true, true, false, false, false]), "Rent")).toBe("MISS"); // 40%
    expect(verdictOf(mk([true, true, true, true, true]), "Rent")).toBe("MISS"); // 100% is too wide a range
  });
  it("speed: under 2 minutes, judged on the slowest run too", () => {
    const runs = [
      { label: "a", seconds: 30, usd: 0.2, calls: 3, source: "x" },
      { label: "b", seconds: 125, usd: 0.3, calls: 5, source: "x" },
    ];
    const i = { ...empty, runs };
    expect(verdictOf(i, "Speed: median")).toBe("PASS");
    expect(verdictOf(i, "Speed: slowest")).toBe("MISS");
    expect(verdictOf(i, "Cost")).toBe("PASS");
  });
});

describe("the full report", () => {
  it("renders every section, the owner's summary on top and a Limitations section last before reproduction", () => {
    const md = renderFullReport({ ...empty, summary: "OWNER SUMMARY TEXT", tax: { results: [row(0.05), row(0.5)], csv: "x.csv", generatedAt: "t" } });
    for (const h of ["## Scorecard", "## Tax backtest", "## Rent calibration", "## Critic", "## Trust", "## Speed and cost", "## Investor review", "## Limitations", "## How to reproduce"]) expect(md).toContain(h);
    expect(md.indexOf("OWNER SUMMARY TEXT")).toBeLessThan(md.indexOf("## Scorecard"));
    expect(md).toContain("not yet the 30-parcel baseline");
    expect(md).toContain("No rule, rate or default was changed");
  });
});
