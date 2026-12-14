import { z } from "zod";
import { parseTaxDistrict, taxAtPurchasePrice, taxFromAssessedValue, type MillageResult } from "@/lib/millage/lookup";
import type { Parcel } from "@/lib/parcel/schema";
import { ASSESSMENT_RATIO, GEORGIA_RULES, ruleList, type RuleId } from "./rules/georgia";

const RULE_IDS: readonly string[] = GEORGIA_RULES.map((r) => r.id);
const RuleIdSchema = z.string().refine((id) => RULE_IDS.includes(id), "not a rule in georgia.ts");

/**
 * The tax worker's answer. All math is plain code; nothing here comes from a language model.
 * Dollars are per year, for the first full tax year after the county records the sale.
 */
export const TaxEstimateSchema = z.object({
  /** Tax if the county reassesses at the price, or keeps the seller's value if that is higher. Underwrite this. */
  high: z.number().nullable(),
  /** Tax if the county reassesses at the price, or keeps the seller's value if that is lower. Null if the seller's value is unknown. */
  low: z.number().nullable(),
  /** Tax on the seller's current assessed value at the same rate, before any exemption the seller gets. */
  sellerTaxBeforeExemptions: z.number().nullable(),
  /**
   * The part of high/low that appears on the Fulton County bill. Equal to high/low unless the city bills its own
   * property tax; then the city levy is left out here (you pay it to the city) but stays inside high/low.
   */
  countyBillHigh: z.number().nullable(),
  countyBillLow: z.number().nullable(),
  /** Yearly city tax you would pay the city directly (high case), or null when the county bill already includes it. */
  separateCityTaxHigh: z.number().nullable(),
  /** The price used (the asking price), or null if it was not usable. */
  price: z.number().nullable(),
  mills: z.number().nullable(),
  millageYear: z.number().int().nullable(),
  /** Rules from georgia.ts that this estimate relies on. */
  ruleIds: z.array(RuleIdSchema),
  /** Rules we deliberately did not apply (for example repealed ones), so the card can explain why. */
  notAppliedRuleIds: z.array(RuleIdSchema),
  caveats: z.array(z.string()),
  /** Set when no estimate could be made; explains why. */
  unavailableReason: z.string().nullable(),
});

export type TaxEstimate = z.infer<typeof TaxEstimateSchema>;

const unavailable = (price: number | null, reason: string, mills: number | null = null): TaxEstimate =>
  TaxEstimateSchema.parse({
    high: null,
    low: null,
    sellerTaxBeforeExemptions: null,
    countyBillHigh: null,
    countyBillLow: null,
    separateCityTaxHigh: null,
    price,
    mills,
    millageYear: null,
    ruleIds: [],
    notAppliedRuleIds: [],
    caveats: [],
    unavailableReason: reason,
  });

/**
 * Estimates the yearly property tax a buyer will pay.
 *
 * Two outcomes bracket it:
 *  - the county reassesses to your price (a recent arm's-length sale is the best evidence of value), or
 *  - the county keeps the seller's current value.
 * `high` is the larger and `low` the smaller. Since 2025 the sale price is no longer a legal ceiling
 * (rule GA-SALE-CAP was repealed), so the higher of the two is the safe number to underwrite.
 * A rental gets no homestead exemption, so none is applied.
 */
export function estimateTax(parcel: Parcel, price: number, millage: MillageResult | null): TaxEstimate {
  if (!Number.isFinite(price) || price <= 0) return unavailable(null, "Enter an asking price above zero.");
  if (!millage) {
    return unavailable(price, `We don't have a tax rate for district ${parcel.taxDistrict ?? "(unknown)"}, so we can't estimate the tax. We won't guess.`);
  }

  const mills = millage.totalMills;
  const taxAtPrice = taxAtPurchasePrice(price, mills);

  const sellerAssessed =
    parcel.assessedValue ?? (parcel.appraisedValue !== null ? parcel.appraisedValue * ASSESSMENT_RATIO : null);
  const sellerTax = sellerAssessed === null ? null : taxFromAssessedValue(sellerAssessed, mills);

  const high = sellerTax === null ? taxAtPrice : Math.max(taxAtPrice, sellerTax);
  const low = sellerTax === null ? null : Math.min(taxAtPrice, sellerTax);

  const ruleIds: RuleId[] = ["GA-ASSESS-40", "GA-FMV-DEFINITION", "GA-HOMESTEAD", "GA-JAN1"];
  const caveats: string[] = [...millage.caveats];

  caveats.push(
    "Since 2025 Georgia no longer caps a home's value at its last sale price, so the county could value it above what you pay. Underwrite the high figure, but it is not a guaranteed ceiling.",
  );
  if (sellerTax === null) {
    caveats.push("The county's current value for this home was not available, so there is no low case and no comparison with the seller's tax.");
  } else if (taxAtPrice < sellerTax) {
    caveats.push(
      "Your price is below the county's current value. Your tax could fall to the low figure, but the county is not required to cut the value, so it may keep the current one.",
    );
  }
  if (parcel.exemptionCode) {
    ruleIds.push("GA-HB581-NO-TRANSFER");
    caveats.push(
      `The seller has exemption code ${parcel.exemptionCode}. A seller's homestead exemption does not pass to a buyer, so the seller's bill understates what you will pay.`,
    );
  }
  caveats.push("No homestead exemption is assumed, because a rental does not qualify.");
  caveats.push(
    "The year's bill goes to whoever owned the home on January 1 (usually the seller; the sale contract decides any split). This estimate is for the first full year after the county records your sale.",
  );
  if (millage.confidence === "disputed") {
    caveats.push("Sources disagree on this rate, so treat the estimate with extra care.");
  }

  let countyBillHigh = high;
  let countyBillLow = low;
  let separateCityTaxHigh: number | null = null;
  if (!millage.localTaxOnCountyBill) {
    const taxAtPriceCounty = taxAtPurchasePrice(price, millage.countyBillMills);
    const sellerCounty =
      sellerAssessed === null ? null : taxFromAssessedValue(sellerAssessed, millage.countyBillMills);
    countyBillHigh = sellerCounty === null ? taxAtPriceCounty : Math.max(taxAtPriceCounty, sellerCounty);
    countyBillLow = sellerCounty === null ? null : Math.min(taxAtPriceCounty, sellerCounty);
    separateCityTaxHigh = Math.round((high - countyBillHigh) * 100) / 100;
  }

  const prefix = parseTaxDistrict(parcel.taxDistrict ?? "")?.prefix;
  if (prefix && prefix !== "70" && !ruleList("FULTON-BILL-SCOPE").includes(prefix)) {
    ruleIds.push("FULTON-BILL-SCOPE");
    caveats.push(
      `${millage.jurisdiction} bills its own property tax. The high and low figures include it, but you pay it to the city, not on your Fulton County bill. The county-bill-only figures leave it out.`,
    );
  }

  return TaxEstimateSchema.parse({
    high,
    low,
    sellerTaxBeforeExemptions: sellerTax,
    countyBillHigh,
    countyBillLow,
    separateCityTaxHigh,
    price,
    mills,
    millageYear: millage.year,
    ruleIds,
    notAppliedRuleIds: ["GA-SALE-CAP"],
    caveats,
    unavailableReason: null,
  });
}
