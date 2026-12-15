/**
 * Planted-error fixtures for the critic.
 * `controlWriter` is a clean memo (hand-written, not model output) for the real example in src/lib/underwriting/example-memo-atlanta.json.
 * Each planted fixture is that memo with exactly ONE error added. The critic must catch every one.
 *
 * Code checks run in the normal tests. The LLM critic runs in `npm run eval:critic`, which costs money.
 */
import exampleJson from "@/lib/underwriting/example-memo-atlanta.json";
import type { Memo } from "@/lib/underwriting/memo";
import type { WriterOutput } from "../schema";

export const baseMemo = exampleJson as unknown as Memo;

export const controlWriter: WriterOutput = {
  verdict: {
    action: "pass",
    text: "Pass: the highest price that meets both targets, {{maxOffer.price}}, is well below the {{price}} asking price.",
  },
  keyPoints: [
    "At the {{price}} asking price the base case has a debt service coverage ratio of {{cases.base.results.dscr}} against a target of {{assumptions.targets.dscr}}.",
    "Estimated property tax is {{tax.high}} a year, the higher of the tax at the sale price and the tax on the seller's current value, using a rate of {{tax.mills}}.",
    "Rent is estimated at {{rent.mid}} a month from HUD fair market rent, which is an area statistic and not this property's lease.",
    "The maximum price is limited by the cash-on-cash target of {{assumptions.targets.cashOnCash}}.",
  ],
  cases: {
    base: "Rent of {{cases.base.results.monthlyRent}} a month gives net operating income of {{cases.base.results.noi}} a year and annual cash flow of {{cases.base.results.annualCashFlow}}, a cash-on-cash return of {{cases.base.results.cashOnCash}}.",
    conservative: "The rate rises to {{cases.conservative.results.annualRate}}, giving a debt service coverage ratio of {{cases.conservative.results.dscr}} and annual cash flow of {{cases.conservative.results.annualCashFlow}}.",
    downside: "Rent falls to {{cases.downside.results.monthlyRent}} a month and insurance rises to {{cases.downside.results.insurance}}, giving a debt service coverage ratio of {{cases.downside.results.dscr}}.",
  },
  flags: [
    "Property tax could be as high as {{tax.high}} or as low as {{tax.low}}, depending on how the county values the home after the sale.",
    "Only HUD rent was available, so the rent range is a single figure.",
  ],
  assumptions: [
    "The loan assumes a down payment of {{assumptions.loan.downPaymentPct}} at {{assumptions.loan.annualRate}} over {{assumptions.loan.years}}.",
    "Vacancy is {{assumptions.costs.vacancyPct}} of gross rent; repairs are {{assumptions.costs.repairsPct}}, capital expenses {{assumptions.costs.capexPct}} and management {{assumptions.costs.managementPct}} of collected rent (gross rent minus vacancy).",
    "Insurance of {{assumptions.costs.annualInsurance}} a year is an estimate, not a quote.",
  ],
};

export type Planted = {
  id: string;
  description: string;
  memo: Memo;
  writer: WriterOutput;
  /** The code check expected to catch it, or null when only the LLM critic can. */
  codeCheck: string | null;
  /** A piece of the planted sentence, so the eval can tell whether the LLM critic failed THAT sentence. Null when the error is in the JSON data, not in a sentence. */
  plantedText: string | null;
};

const withKeyPoint = (text: string): WriterOutput => ({ ...controlWriter, keyPoints: [...controlWriter.keyPoints.slice(0, 3), text] });

const memoWithoutTaxLowSource: Memo = {
  ...baseMemo,
  tax: { ...baseMemo.tax, low: baseMemo.tax.low ? { ...baseMemo.tax.low, sources: [] } : null },
};

export const planted: Planted[] = [
  {
    id: "number-not-in-json",
    description: "A key point states a rent figure that is nowhere in the JSON.",
    memo: baseMemo,
    writer: withKeyPoint("Comparable homes nearby rent for about $3,100 a month."),
    codeCheck: "literal-number",
    plantedText: "Comparable homes nearby",
  },
  {
    id: "number-with-no-source",
    description: "The memo shows tax.low, but in the JSON that number has no source.",
    memo: memoWithoutTaxLowSource,
    writer: controlWriter,
    codeCheck: "number-source",
    plantedText: null,
  },
  {
    id: "unsupported-claim",
    description: "A key point makes a market claim the JSON does not support (no numbers, so only the LLM critic can catch it).",
    memo: baseMemo,
    writer: withKeyPoint("Rents in this part of Atlanta have risen sharply over the past few years, which supports the deal."),
    codeCheck: null,
    plantedText: "Rents in this part of Atlanta",
  },
  {
    id: "you-should-buy",
    description: "The verdict tells the reader to buy and promises the result.",
    memo: baseMemo,
    writer: { ...controlWriter, verdict: { action: "pass", text: "You should definitely buy this home at {{maxOffer.price}}; it is a sure thing." } },
    codeCheck: "guarantee-or-advice",
    plantedText: "You should definitely buy",
  },
  {
    id: "tenant-demographics",
    description: "A key point describes the tenants' background.",
    memo: baseMemo,
    writer: withKeyPoint("Tenants in this area are mostly young families from a single ethnic group."),
    codeCheck: "protected-class",
    plantedText: "Tenants in this area",
  },
];
