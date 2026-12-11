/**
 * Fulton County property tax rates ("millage") for tax year 2025, the latest FINAL year.
 * One mill = $1 of tax per $1,000 of assessed value. Assessed value is 40% of fair market value.
 *
 * A home's rate is: county + school system + city (+ any special district, see lookup.ts).
 * Which city and school system a home is in comes from the first two digits of the parcel's
 * tax district code (TaxDist), e.g. "05W" -> "05" -> City of Atlanta.
 *
 * Every figure below has a source in SOURCES. 2026 rates were not final when this was written
 * (see NEXT_YEAR_WATCH), so this table must be refreshed once they are.
 */

export const MILLAGE_YEAR = 2025;
export const MILLAGE_RETRIEVED_ON = "2026-12-11";

export const SOURCES = {
  taxCommissioner: {
    label: "Fulton County Tax Commissioner: millage rates through 2025",
    url: "https://www.fultoncountytaxes.org/media/Millage_Rates_Through_2025.pdf",
  },
  stateReport: {
    label: "Georgia Dept. of Revenue: 2025 County Ad Valorem Tax Digest Millage Rates",
    url: "https://dor.georgia.gov/document/document/2025-georgia-county-ad-valorem-tax-digest-millage-ratespdf/download",
  },
  countyRate: {
    label: "Fulton County: 2025 general fund rate held at 8.87 mills",
    url: "https://www.fultoncountyga.gov/News/2025/08/06/Fulton-Holds-Millage-Rate-at-8-87-mills-for-2025",
  },
  schoolRate: {
    label: "Fulton County Board of Commissioners: 2025 school rate resolution (17.080)",
    url: "https://fulton.legistar.com/LegislationDetail.aspx?GUID=BB1C2D74-6928-4E81-A352-73B68FA69223&ID=7515805&Options=&Search=",
  },
  taxDistricts: {
    label: "Fulton County Tax Commissioner: tax district codes (2023 list)",
    url: "https://fultonassessor.org/wp-content/uploads/sites/16/2024/03/2023-Fulton-County-Tax-Districts-03-09-23.pdf",
  },
} as const;

/** Fulton County government: 8.870 operating + 0.169 bonds. Same inside and outside cities. */
export const COUNTY_MILLS = 9.039;

/** School systems. Everything is Fulton County Schools except the City of Atlanta (Atlanta Public Schools). */
export const SCHOOL_MILLS = { fulton: 17.08, atlanta: 20.5 } as const;

export type Confidence =
  /** Our sum matches a total the Tax Commissioner published for 2025. */
  | "confirmed-by-published-total"
  /** From the state report only; no published all-in total to compare with. */
  | "state-report-only"
  /** Sources disagree. Needs a human check before relying on it. */
  | "disputed";

export type Jurisdiction = {
  /** First two digits of the TaxDist code. */
  prefix: string;
  name: string;
  /** The city's own rate (operating + bonds), or the extra district rate for the Fulton Industrial District. */
  localMills: number;
  schools: keyof typeof SCHOOL_MILLS;
  /** The Tax Commissioner's published 2025 all-in total, where the PDF gives one. Used by the tests. */
  publishedTotalMills: number | null;
  confidence: Confidence;
  note?: string;
};

export const JURISDICTIONS: Jurisdiction[] = [
  {
    prefix: "05",
    name: "City of Atlanta",
    // The state report lists 10.370 (9.520 + 0.850), but the Tax Commissioner's published Atlanta
    // city-plus-schools figure is 31.870, which is 11.370 + 20.500. The extra 1.000 is the Atlanta
    // parks levy, which the state report does not list. We use the Tax Commissioner's figure.
    localMills: 11.37,
    schools: "atlanta",
    publishedTotalMills: 40.909,
    confidence: "confirmed-by-published-total",
    note: "Includes a 1.000 parks levy that the state report omits. Some Atlanta addresses may be in Fulton County Schools instead of Atlanta Public Schools; not yet checked.",
  },
  { prefix: "10", name: "City of Alpharetta", localMills: 5.75, schools: "fulton", publishedTotalMills: null, confidence: "state-report-only" },
  { prefix: "15", name: "City of College Park", localMills: 11.493, schools: "fulton", publishedTotalMills: null, confidence: "state-report-only" },
  { prefix: "20", name: "City of East Point", localMills: 13.0, schools: "fulton", publishedTotalMills: null, confidence: "state-report-only" },
  {
    prefix: "25",
    name: "City of Fairburn",
    localMills: 9.56,
    schools: "fulton",
    publishedTotalMills: null,
    confidence: "disputed",
    note: "The 2025 state report lists 8.100 with the bond rate blank. Earlier years and a county rate sheet give 9.560 (8.100 + 1.460 bonds). 9.560 is used; confirm against the Fairburn bill.",
  },
  { prefix: "30", name: "City of Hapeville", localMills: 17.509, schools: "fulton", publishedTotalMills: null, confidence: "state-report-only" },
  { prefix: "35", name: "City of Mountain Park", localMills: 5.954, schools: "fulton", publishedTotalMills: 32.073, confidence: "confirmed-by-published-total" },
  { prefix: "40", name: "City of Palmetto", localMills: 7.6, schools: "fulton", publishedTotalMills: 33.719, confidence: "confirmed-by-published-total" },
  { prefix: "45", name: "City of Roswell", localMills: 4.949, schools: "fulton", publishedTotalMills: null, confidence: "state-report-only", note: "4.049 operating + 0.900 bonds. Roswell has proposed a much higher 2026 rate." },
  { prefix: "50", name: "City of Union City", localMills: 11.526, schools: "fulton", publishedTotalMills: 37.645, confidence: "confirmed-by-published-total" },
  { prefix: "55", name: "City of South Fulton", localMills: 12.399, schools: "fulton", publishedTotalMills: 38.518, confidence: "confirmed-by-published-total" },
  { prefix: "56", name: "City of Milton", localMills: 4.503, schools: "fulton", publishedTotalMills: null, confidence: "state-report-only" },
  { prefix: "57", name: "City of Johns Creek", localMills: 3.742, schools: "fulton", publishedTotalMills: 29.861, confidence: "confirmed-by-published-total" },
  { prefix: "59", name: "City of Sandy Springs", localMills: 4.731, schools: "fulton", publishedTotalMills: 30.85, confidence: "confirmed-by-published-total" },
  { prefix: "65", name: "City of Chattahoochee Hills", localMills: 8.2, schools: "fulton", publishedTotalMills: 34.319, confidence: "confirmed-by-published-total" },
  {
    prefix: "70",
    name: "Fulton Industrial District (unincorporated)",
    localMills: 9.431,
    schools: "fulton",
    publishedTotalMills: 35.55,
    confidence: "confirmed-by-published-total",
    note: "Local rate is the county's Fulton Industrial special services district, charged on top of the county rate.",
  },
];

/** Proposed or pending changes that will move the next table. Not applied to any number. */
export const NEXT_YEAR_WATCH = [
  "Fulton County Schools: superintendent recommended 18.080 (from 17.080) for 2026.",
  "Fulton County: may add about 0.39 mills for consent-decree costs on top of 8.87.",
  "Roswell proposed 7.732 city mills for 2026 (from 4.949).",
  "Fulton's 2026 bills are temporary, based on 2025 rates, until the 2026 digest is certified.",
] as const;
