/**
 * Two example memos for the pull request. The numbers come from real code runs (the two JSON files).
 * The memo TEXT is hand-written in the shape the writer must return, because no Anthropic key was available when this was built.
 * It goes through the real placeholder filler, code checks and renderer, so it shows exactly what the pipeline outputs.
 * Replace with real model output by running: npm run write-memo -- <json file>
 */
import atlantaJson from "@/lib/underwriting/example-memo-atlanta.json";
import johnsCreekJson from "../examples/memo-johns-creek.json";
import type { Memo } from "@/lib/underwriting/memo";
import type { WriterOutput } from "../schema";
import { controlWriter } from "./planted";

export const johnsCreekWriter: WriterOutput = {
  verdict: {
    action: "pass",
    text: "Pass: the highest price that meets both targets, {{maxOffer.price}}, is far below the {{price}} asking price.",
  },
  keyPoints: [
    "At the asking price the base case does not cover its loan payments: net operating income is {{cases.base.results.noi}} a year against yearly debt service of {{cases.base.results.yearlyDebtService}}.",
    "The base case debt service coverage ratio is {{cases.base.results.dscr}}, against a target of {{assumptions.targets.dscr}}.",
    "Estimated property tax is {{tax.high}} a year, the higher of the tax at the sale price and the tax on the seller's current value, at a rate of {{tax.mills}}.",
    "The maximum price is limited by the cash-on-cash target of {{assumptions.targets.cashOnCash}}.",
  ],
  cases: {
    base: "Rent of {{cases.base.results.monthlyRent}} a month gives annual cash flow of {{cases.base.results.annualCashFlow}} and a cash-on-cash return of {{cases.base.results.cashOnCash}}.",
    conservative: "The rate rises to {{cases.conservative.results.annualRate}}, giving a debt service coverage ratio of {{cases.conservative.results.dscr}} and annual cash flow of {{cases.conservative.results.annualCashFlow}}.",
    downside: "Rent falls to {{cases.downside.results.monthlyRent}} a month and vacancy doubles, giving net operating income of {{cases.downside.results.noi}} and a debt service coverage ratio of {{cases.downside.results.dscr}}.",
  },
  flags: [
    "Property tax could be as high as {{tax.high}} or as low as {{tax.low}}, depending on how the county values the home after the sale.",
    "Only HUD rent was available, so the rent range is a single figure and the Census cross-check is missing.",
    "Insurance of {{assumptions.costs.annualInsurance}} a year is an estimate, not a quote.",
  ],
  assumptions: [
    "The loan assumes a down payment of {{assumptions.loan.downPaymentPct}} at {{assumptions.loan.annualRate}} over {{assumptions.loan.years}}.",
    "Vacancy is {{assumptions.costs.vacancyPct}} of gross rent; repairs are {{assumptions.costs.repairsPct}}, capital expenses {{assumptions.costs.capexPct}} and management {{assumptions.costs.managementPct}} of collected rent (gross rent minus vacancy).",
    "Closing costs are {{assumptions.costs.closingCostPct}} of the price. Repairs, capital expenses, management, closing costs and both targets are owner-approved starting assumptions, not measured facts.",
  ],
};

export const examples: { id: string; title: string; memo: Memo; writer: WriterOutput }[] = [
  { id: "atlanta", title: "836 Ponce De Leon Ter NE, Atlanta", memo: atlantaJson as unknown as Memo, writer: controlWriter },
  { id: "johns-creek", title: "405 Cadeleigh Ct, Johns Creek", memo: johnsCreekJson as unknown as Memo, writer: johnsCreekWriter },
];
