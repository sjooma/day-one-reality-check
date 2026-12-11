import {
  COUNTY_MILLS,
  JURISDICTIONS,
  MILLAGE_RETRIEVED_ON,
  MILLAGE_YEAR,
  SCHOOL_MILLS,
  SOURCES,
  type Confidence,
} from "./data";

export type MillageComponent = { name: string; mills: number; source: { label: string; url: string } };

export type MillageResult = {
  taxDistrict: string;
  year: number;
  retrievedOn: string;
  jurisdiction: string;
  components: MillageComponent[];
  /** Sum of components, rounded to 3 decimals (the precision rates are published at). */
  totalMills: number;
  confidence: Confidence;
  /** Things the reader should know before relying on this number. */
  caveats: string[];
};

const round3 = (n: number) => Math.round(n * 1000) / 1000;

/** "05W" -> { prefix: "05", suffix: "W" }. Returns null if it doesn't look like a Fulton district code. */
export function parseTaxDistrict(code: string): { prefix: string; suffix: string } | null {
  const match = /^(\d{2})([A-Z]{0,2})$/.exec(code.trim().toUpperCase());
  return match ? { prefix: match[1], suffix: match[2] } : null;
}

/**
 * Total millage for a parcel's tax district code, with every component sourced.
 * Returns null when the code is unknown, so callers must handle "we don't know" instead of guessing.
 */
export function lookupMillage(taxDistrict: string | null | undefined): MillageResult | null {
  if (!taxDistrict) return null;
  const parsed = parseTaxDistrict(taxDistrict);
  if (!parsed) return null;
  const jurisdiction = JURISDICTIONS.find((j) => j.prefix === parsed.prefix);
  if (!jurisdiction) return null;

  const isFid = jurisdiction.prefix === "70";
  const components: MillageComponent[] = [
    { name: "Fulton County", mills: COUNTY_MILLS, source: SOURCES.countyRate },
    {
      name: jurisdiction.schools === "atlanta" ? "Atlanta Public Schools" : "Fulton County Schools",
      mills: SCHOOL_MILLS[jurisdiction.schools],
      source: SOURCES.schoolRate,
    },
    {
      name: isFid ? "Fulton Industrial special services district" : jurisdiction.name,
      mills: jurisdiction.localMills,
      source: jurisdiction.prefix === "05" ? SOURCES.taxCommissioner : SOURCES.stateReport,
    },
  ];

  const caveats: string[] = [];
  if (jurisdiction.note) caveats.push(jurisdiction.note);
  if (jurisdiction.confidence === "state-report-only") {
    caveats.push("Rate comes from the state report only; the county publishes no all-in total to check it against.");
  }
  if (parsed.suffix) {
    caveats.push(
      `District ${parsed.prefix}${parsed.suffix} is a sub-district of ${jurisdiction.name} (for example a tax allocation district, improvement district or special service district; ` +
        `see ${SOURCES.taxDistricts.url}). Tax allocation districts add no millage, but improvement-district and Beltline levies are NOT included here, ` +
        `and whether they apply to a single-family home has not been verified.`,
    );
  }
  caveats.push(`Rates are for tax year ${MILLAGE_YEAR}. Later years' rates may differ.`);

  return {
    taxDistrict: taxDistrict.trim().toUpperCase(),
    year: MILLAGE_YEAR,
    retrievedOn: MILLAGE_RETRIEVED_ON,
    jurisdiction: jurisdiction.name,
    components,
    totalMills: round3(components.reduce((sum, c) => sum + c.mills, 0)),
    confidence: jurisdiction.confidence,
    caveats,
  };
}

/** Tax in dollars: assessed value times mills, divided by 1,000. */
export function taxFromAssessedValue(assessedValue: number, mills: number): number {
  return Math.round(((assessedValue * mills) / 1000) * 100) / 100;
}

/** Georgia assesses at 40% of fair market value. */
export const ASSESSMENT_RATIO = 0.4;

/** Property tax if the home were reassessed at its sale price and got no exemption (a rental gets none). */
export function taxAtPurchasePrice(price: number, mills: number): number {
  return taxFromAssessedValue(price * ASSESSMENT_RATIO, mills);
}

export type TaxComparison = {
  /** Tax if reassessed at the asking price with no exemption. */
  postPurchaseTax: number;
  /** Tax on the seller's current assessed value at the same rate, before any exemption they may get. */
  sellerTaxBeforeExemptions: number | null;
  /** postPurchaseTax minus sellerTaxBeforeExemptions; null if the seller's value is unknown. */
  difference: number | null;
};

/**
 * Compares the tax you would pay after buying with the tax on the seller's current value.
 * The seller's real bill is lower than "before exemptions" if they have a homestead exemption,
 * so the true jump can be larger than `difference`.
 */
export function compareTax(price: number, sellerAssessedValue: number | null, mills: number): TaxComparison {
  const postPurchaseTax = taxAtPurchasePrice(price, mills);
  const sellerTaxBeforeExemptions = sellerAssessedValue === null ? null : taxFromAssessedValue(sellerAssessedValue, mills);
  return {
    postPurchaseTax,
    sellerTaxBeforeExemptions,
    difference: sellerTaxBeforeExemptions === null ? null : Math.round((postPurchaseTax - sellerTaxBeforeExemptions) * 100) / 100,
  };
}
