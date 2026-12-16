/** Helpers that turn the memo JSON and the writer's text into what the memo page shows. Plain code, no model. */
import type { Memo, SourceRef } from "@/lib/underwriting/memo";
import { flattenFacts, formatFact, PLACEHOLDER, type Fact } from "./facts";
import type { WriterOutput } from "./schema";

export type Segment =
  | { kind: "text"; text: string }
  | { kind: "fig"; path: string; shown: string; sourceIds: string[]; formula?: string };

/** Splits a sentence with {{placeholders}} into plain text and figures, so each figure can link to its source. */
export function segmentsOf(text: string, facts: Map<string, Fact>): Segment[] {
  const out: Segment[] = [];
  let last = 0;
  for (const m of text.matchAll(PLACEHOLDER)) {
    const at = m.index ?? 0;
    if (at > last) out.push({ kind: "text", text: text.slice(last, at) });
    const fact = facts.get(m[1]);
    out.push(fact ? { kind: "fig", path: m[1], shown: formatFact(m[1], fact.value), sourceIds: fact.sources, formula: fact.formula } : { kind: "text", text: "[unknown figure]" });
    last = at + m[0].length;
  }
  if (last < text.length) out.push({ kind: "text", text: text.slice(last) });
  return out;
}

/** The source a figure links to: the calculation for worked-out numbers, otherwise the first source with a web page. */
export function primarySourceId(ids: string[], sources: Memo["sources"]): string | null {
  if (ids.length === 0) return null;
  if (ids.includes("calc")) return "calc";
  return ids.find((id) => sources[id]?.url) ?? ids[0];
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "2026-12-14" or a full ISO time -> "Dec 14, 2026". Always uses the UTC date so the page reads the same everywhere. */
export function formatDate(iso: string | null | undefined): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? "");
  return m ? `${MONTHS[Number(m[2]) - 1]} ${Number(m[3])}, ${m[1]}` : "date not recorded";
}

/** Who set an assumption, read from its source. */
export function whoSet(ids: string[], sources: Memo["sources"]): string {
  const ref: SourceRef | undefined = sources[ids[0]];
  if (!ref) return "Not recorded";
  if (ref.kind === "user input") return "You";
  const note = ref.note ?? "";
  if (/awaiting owner decision/i.test(note)) return "Builder's proposal, awaiting the owner";
  if (/approved by the owner|^owner decision|chosen by the owner/i.test(note)) {
    const d = /\d{4}-\d{2}-\d{2}/.exec(note)?.[0];
    return d ? `Owner, decided ${formatDate(d)}` : "Owner";
  }
  return "Default estimate";
}

export type AssumptionRow = { label: string; path: string; shown: string; sourceIds: string[]; who: string };

export function assumptionRows(memo: Memo): AssumptionRow[] {
  const facts = flattenFacts(memo);
  const defs: [string, string][] = [
    ["Down payment", "assumptions.loan.downPaymentPct"],
    ["Interest rate", "assumptions.loan.annualRate"],
    ["Loan term", "assumptions.loan.years"],
    ["Vacancy (share of gross rent)", "assumptions.costs.vacancyPct"],
    ["Repairs (share of collected rent)", "assumptions.costs.repairsPct"],
    ["Capital expenses (share of collected rent)", "assumptions.costs.capexPct"],
    ["Management (share of collected rent)", "assumptions.costs.managementPct"],
    ["Closing costs (share of price)", "assumptions.costs.closingCostPct"],
    [memo.assumptions.costs.insuranceLabel === "user quote" ? "Insurance a year (your quote)" : "Insurance a year (estimate)", "assumptions.costs.annualInsurance"],
    ["Target debt service coverage", "assumptions.targets.dscr"],
    ["Target cash-on-cash return", "assumptions.targets.cashOnCash"],
  ];
  const rows: AssumptionRow[] = [];
  for (const [label, path] of defs) {
    const f = facts.get(path);
    if (f) rows.push({ label, path, shown: formatFact(path, f.value), sourceIds: f.sources, who: whoSet(f.sources, memo.sources) });
  }
  return rows;
}

export const CASE_NAMES = ["base", "conservative", "downside"] as const;
export const CASE_ROWS: { key: string; label: string }[] = [
  { key: "monthlyRent", label: "Rent a month" },
  { key: "annualRate", label: "Interest rate" },
  { key: "noi", label: "Net operating income a year" },
  { key: "yearlyDebtService", label: "Loan payments a year" },
  { key: "dscr", label: "Debt service coverage" },
  { key: "annualCashFlow", label: "Cash flow a year" },
  { key: "cashOnCash", label: "Cash-on-cash return" },
];

export type TableCell = { path: string; shown: string; sourceIds: string[]; formula?: string } | null;
export function caseTable(memo: Memo): { label: string; cells: TableCell[] }[] {
  const facts = flattenFacts(memo);
  return CASE_ROWS.map((row) => ({
    label: row.label,
    cells: CASE_NAMES.map((name) => {
      const path = `cases.${name}.results.${row.key}`;
      const f = facts.get(path);
      return f ? { path, shown: formatFact(path, f.value), sourceIds: f.sources, formula: f.formula } : null;
    }),
  }));
}

/** Every source a number on the page points to, in the memo's own order, so the Sources list matches what is shown. */
export function sourcesShown(memo: Memo, writer: WriterOutput): string[] {
  const facts = flattenFacts(memo);
  const paths = new Set<string>(["price", "maxOffer.price"]);
  const texts = [writer.verdict.text, ...writer.keyPoints, ...Object.values(writer.cases), ...writer.flags, ...writer.assumptions];
  for (const t of texts) for (const m of t.matchAll(PLACEHOLDER)) paths.add(m[1]);
  for (const row of caseTable(memo)) for (const c of row.cells) if (c) paths.add(c.path);
  for (const r of assumptionRows(memo)) paths.add(r.path);
  const wanted = new Set<string>();
  for (const p of paths) {
    const f = facts.get(p);
    if (!f) continue;
    for (const id of f.sources) wanted.add(id);
  }
  return Object.keys(memo.sources).filter((id) => wanted.has(id));
}
