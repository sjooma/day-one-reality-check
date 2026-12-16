/**
 * Critic layer (a): checks done in plain code, no language model.
 * They run on the writer's raw output (placeholders still in) and on the final markdown.
 */
import type { Memo } from "@/lib/underwriting/memo";
import { flattenFacts, PERCENT_LEAVES, PLACEHOLDER, placeholdersIn } from "./facts";
import { DISCLAIMER_LINE, type Failure, type WriterOutput } from "./schema";

/** Every text field of the writer output with a label for error messages. */
export function textFields(w: WriterOutput): { where: string; text: string }[] {
  return [
    { where: "verdict", text: w.verdict.text },
    ...w.keyPoints.map((text, i) => ({ where: `keyPoints[${i}]`, text })),
    { where: "cases.base", text: w.cases.base },
    { where: "cases.conservative", text: w.cases.conservative },
    { where: "cases.downside", text: w.cases.downside },
    ...w.flags.map((text, i) => ({ where: `flags[${i}]`, text })),
    ...w.assumptions.map((text, i) => ({ where: `assumptions[${i}]`, text })),
  ];
}

/**
 * Owner decision, 2026-12-15: if the highest price that meets both targets is below 90% of the asking price,
 * the verdict is "pass" (the seller would have to cut the price by more than 10%, which is not a realistic offer).
 */
export const MIN_OFFER_SHARE_OF_ASKING = 0.9;

/** The verdict the data requires. Code decides this, not the model. */
export function requiredAction(memo: Memo): "offer_up_to_max" | "pass" {
  const max = memo.maxOffer.price?.value ?? null;
  return max === null || max < memo.price.value * MIN_OFFER_SHARE_OF_ASKING ? "pass" : "offer_up_to_max";
}

/** People-related words. The product never uses tenant, applicant or protected-class information. */
const PROTECTED = [
  /\b(tenants?|renters?|applicants?|occupants?|lessees?)\b/i,
  /\b(race|racial|racially|ethnic|ethnicity|ethnicities|minorit(y|ies)|immigrants?|nationality|national origin)\b/i,
  /\b(religion|religious|christian|muslim|jewish|hindu)\b/i,
  /\b(gender|sex|male|female|women|men|pregnan\w*|marital|single mothers?|familial status|families|family-friendly)\b/i,
  /\b(disabled|disabilit\w*|handicap\w*|elderly|seniors?|age group|young professionals?|retirees?)\b/i,
  /\b(demographics?|demographic|income of (the )?(residents|households)|section ?8|vouchers?|source of income)\b/i,
  /\b(black|white|hispanic|latino|latina|asian)\b (residents|neighbors|neighbours|households|families|community|population)/i,
];
const RENT_ADVICE = [
  /\b(raise|lower|increase|decrease|reduce|set|charge|list|price|ask for|bump)\b[^.]{0,25}\b(the |your |its )?rent\b/i,
  /\b(should|could|can|must|ought to)\b[^.]{0,40}\b(charge|ask for|set|list|raise)\b[^.]{0,30}\brent/i,
  /\brent (it|the (home|house|property)) (at|for)\b/i,
];
const GUARANTEE_OR_ADVICE = [
  /\bguarantee[ds]?\b/i,
  /\b(definitely|certainly|surely|undoubtedly|without (a )?doubt|for sure)\b/i,
  /\b(no risk|risk[- ]free|can'?t lose|cannot lose|sure (thing|bet)|safe bet|slam dunk)\b/i,
  /\b(will|is going to|are going to) (appreciate|increase in value|make money|be profitable|pay off)\b/i,
  /\byou (should|must|need to|ought to|have to)\b/i,
  /\b(i|we) (recommend|advise|suggest|urge)\b/i,
  /\bshould (buy|purchase|invest|offer|pass)\b/i,
];

/**
 * Code fills in a figure WITH its unit ("30 years", "40.909 mills", "7.5%", "$1,532"). If the writer adds the unit again
 * the memo reads "30 years years". This finds a unit written right next to a placeholder that already prints it.
 */
const REPEATED_UNIT_AFTER: { applies: (leaf: string) => boolean; unit: RegExp; name: string }[] = [
  { applies: (leaf) => leaf === "years", unit: /^\s*-?\s*years?\b/i, name: "years" },
  { applies: (leaf) => leaf === "mills", unit: /^\s*-?\s*mills?\b/i, name: "mills" },
  { applies: (leaf) => leaf === "bedrooms", unit: /^\s*-?\s*(bedrooms?|beds?)\b/i, name: "bedrooms" },
  { applies: (leaf) => PERCENT_LEAVES.has(leaf), unit: /^\s*(%|percent|per cent)/i, name: "percent" },
  { applies: (leaf) => leaf === "dscr", unit: /^x\b/i, name: "x" },
  { applies: (leaf) => !PERCENT_LEAVES.has(leaf) && !["years", "mills", "bedrooms", "dscr"].includes(leaf), unit: /^\s*(dollars?|usd)\b/i, name: "dollars" },
];

/** Returns a description of each place where a placeholder's own unit is written a second time. */
export function repeatedUnits(text: string): string[] {
  const found: string[] = [];
  for (const m of text.matchAll(PLACEHOLDER)) {
    const path = m[1];
    const leaf = path.split(".").pop() ?? path;
    const before = text.slice(0, m.index);
    const after = text.slice((m.index ?? 0) + m[0].length);
    if (/\$\s*$/.test(before) || /\b(usd)\s*$/i.test(before)) found.push(`a currency sign written before {{${path}}}`);
    for (const u of REPEATED_UNIT_AFTER) if (u.applies(leaf) && u.unit.test(after)) found.push(`"${u.name}" written after {{${path}}}`);
  }
  return found;
}

const hit = (patterns: RegExp[], text: string) => patterns.map((p) => text.match(p)?.[0]).find((m) => m !== undefined);

const HAS_URL_OR_EXEMPT_KINDS = new Set(["user input", "default"]);

/** Checks on the writer's raw output against the memo JSON. Returns every problem found. */
export function codeChecks(writer: WriterOutput, memo: Memo): Failure[] {
  const out: Failure[] = [];
  const facts = flattenFacts(memo);
  const fail = (check: string, where: string, detail: string) => out.push({ check, where, detail });

  // Shape: counts the schema cannot express.
  if (writer.keyPoints.length < 3 || writer.keyPoints.length > 5) fail("shape", "keyPoints", `Need 3 to 5 key points, got ${writer.keyPoints.length}.`);
  if (writer.assumptions.length < 1) fail("shape", "assumptions", "List the assumptions.");
  if (/[\n\r]/.test(writer.verdict.text) || writer.verdict.text.length > 300) fail("shape", "verdict", "The verdict must be one line of at most 300 characters.");

  // Verdict agrees with the data.
  const required = requiredAction(memo);
  if (writer.verdict.action !== required) {
    fail(
      "verdict-consistency",
      "verdict",
      required === "pass"
        ? "The verdict must be pass: no price meets the targets, or the maximum offer is below 90% of the asking price."
        : "The verdict must be offer_up_to_max: the maximum offer is at least 90% of the asking price.",
    );
  }
  if (required === "offer_up_to_max" && writer.verdict.action === "offer_up_to_max" && !placeholdersIn(writer.verdict.text).includes("maxOffer.price")) {
    fail("verdict-consistency", "verdict", "An offer verdict must state the maximum with {{maxOffer.price}}.");
  }

  const used = new Set<string>();
  for (const { where, text } of textFields(writer)) {
    // Placeholders exist.
    for (const path of placeholdersIn(text)) {
      used.add(path);
      if (!facts.has(path)) fail("placeholder-unknown", where, `{{${path}}} is not a number in the JSON.`);
    }
    const bare = text.replace(PLACEHOLDER, " ");
    if (/\{\{|\}\}/.test(bare)) fail("placeholder-malformed", where, "A placeholder is not written as {{path}}.");
    // The writer may not type a number.
    const digits = bare.match(/\d[\d,.]*/);
    if (digits) fail("literal-number", where, `The text contains the number "${digits[0]}". Numbers must come from {{placeholders}}.`);
    // The placeholder already prints its own unit.
    for (const d of repeatedUnits(text)) fail("doubled-unit", where, `${d}, but the placeholder already prints its own unit ($, %, years, mills). Write the placeholder alone.`);
    // The reader never sees the JSON, so the memo must not talk about it.
    const j = bare.match(/\bjson\b|\bthe caveats\b|\bthe data says\b/i)?.[0];
    if (j) fail("internal-term", where, `Mentions "${j}". The reader never sees the JSON; state the point directly, or refer to the sources list.`);
    // Content rules.
    const p = hit(PROTECTED, bare);
    if (p) fail("protected-class", where, `Mentions "${p}". Tenant, applicant and protected-class content is not allowed.`);
    const r = hit(RENT_ADVICE, bare);
    if (r) fail("rent-advice", where, `"${r}" reads as rent-setting advice. Report the area rent estimate only.`);
    const g = hit(GUARANTEE_OR_ADVICE, bare);
    if (g) fail("guarantee-or-advice", where, `"${g}" is a guarantee or personal advice. Keep a neutral analyst tone.`);
  }

  // Every number shown has a source with a date, and a URL where one can exist.
  for (const path of used) {
    const f = facts.get(path);
    if (!f) continue;
    if (f.sources.length === 0) {
      fail("number-source", path, `{{${path}}} has no source in the JSON.`);
      continue;
    }
    const refs = f.sources.map((id) => memo.sources[id]);
    if (refs.some((r) => r === undefined)) {
      fail("number-source", path, `{{${path}}} cites a source id that is not in the sources list.`);
      continue;
    }
    if (refs.some((r) => !r.retrievedAt)) fail("number-source", path, `{{${path}}} has a source with no retrieval date.`);
    const hasUrl = refs.some((r) => r.url);
    const onlyUserOrDefault = refs.every((r) => HAS_URL_OR_EXEMPT_KINDS.has(r.kind));
    if (!hasUrl && !onlyUserOrDefault) fail("number-source", path, `{{${path}}} has no source URL.`);
  }
  return out;
}

/** The finished memo must end with the disclaimer. */
export function checkEnding(markdown: string): Failure[] {
  return markdown.trimEnd().endsWith(DISCLAIMER_LINE)
    ? []
    : [{ check: "disclaimer", where: "end", detail: `The memo must end with: ${DISCLAIMER_LINE}` }];
}
