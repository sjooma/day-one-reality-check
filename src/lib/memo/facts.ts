/**
 * Turns the memo JSON into a flat list of numbers the writer may point to, and fills {{placeholders}} with them.
 * A placeholder is the dotted path of a number in the JSON, e.g. {{maxOffer.price}} or {{cases.base.results.dscr}}.
 * The language model never types a number: code looks it up and formats it here.
 */
import type { Memo, Sourced } from "@/lib/underwriting/memo";

export type Fact = { path: string; value: number; sources: string[]; formula?: string };

export const PLACEHOLDER = /\{\{\s*([A-Za-z0-9_.]+)\s*\}\}/g;

/** Every {value, sources} object in the memo, keyed by its dotted path. */
export function flattenFacts(memo: Memo): Map<string, Fact> {
  const facts = new Map<string, Fact>();
  const walk = (node: unknown, path: string) => {
    if (node === null || typeof node !== "object" || Array.isArray(node)) return;
    const o = node as Record<string, unknown>;
    if (typeof o.value === "number" && Array.isArray(o.sources)) {
      const s = o as unknown as Sourced;
      facts.set(path, { path, value: s.value, sources: s.sources, formula: s.formula });
      return;
    }
    for (const [k, v] of Object.entries(o)) walk(v, path ? `${path}.${k}` : k);
  };
  walk(memo, "");
  return facts;
}

export const PERCENT_LEAVES = new Set(["downPaymentPct", "annualRate", "vacancyPct", "repairsPct", "capexPct", "managementPct", "closingCostPct", "cashOnCash"]);

const trim = (n: number, digits: number) => Number(n.toFixed(digits)).toString();
const usd = (n: number) => {
  const s = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(Math.abs(n));
  return n < 0 && Math.round(Math.abs(n)) !== 0 ? `-${s}` : s;
};

/** How a number is shown, decided by the last part of its path. */
export function formatFact(path: string, value: number): string {
  const leaf = path.split(".").pop() ?? path;
  if (PERCENT_LEAVES.has(leaf)) return `${trim(value * 100, 2)}%`;
  if (leaf === "dscr") return `${value.toFixed(2)}x`;
  if (leaf === "mills") return `${value.toFixed(3)} mills`;
  if (leaf === "years") return `${value} years`;
  if (leaf === "bedrooms") return `${value} bedrooms`;
  return usd(value);
}

export const placeholdersIn = (text: string): string[] => [...text.matchAll(PLACEHOLDER)].map((m) => m[1]);

/** Fills placeholders. An unknown path becomes "[unknown figure]" so nothing silently disappears. */
export function fillPlaceholders(text: string, facts: Map<string, Fact>): string {
  return text.replace(PLACEHOLDER, (_, path: string) => {
    const f = facts.get(path);
    return f ? formatFact(path, f.value) : "[unknown figure]";
  });
}
