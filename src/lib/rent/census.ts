import type { Cache } from "./cache";
import { RentSourceError } from "./hud";

export const ACS_YEAR = 2024; // the 2020-2024 5-year release
/** B25031_002 = no bedroom, _003 = 1 bedroom ... _007 = 5 or more bedrooms. */
const variableFor = (bedrooms: number) => `B25031_${String(2 + Math.min(Math.max(bedrooms, 0), 5)).padStart(3, "0")}`;

export type CensusRent = {
  medianGrossRent: number;
  marginOfError: number | null;
  /**
   * True when Census says the median falls in the open-ended top interval (margin of error -333333333).
   * Then the median is a floor ("3,500 or more"), not an exact figure.
   */
  topCoded: boolean;
  dataYear: string;
  /** Address of the query WITHOUT the API key. Safe to show. */
  url: string;
  retrievedAt: string;
};

/**
 * Census uses large negative numbers instead of data. See
 * https://www.census.gov/data/developers/data-sets/acs-1year/notes-on-acs-estimate-and-annotation-values.html
 *  -666666666 estimate could not be computed; -333333333 margin of error: median is in the open-ended top (or bottom)
 *  interval; -555555555 margin of error: estimate is controlled, so treat the margin as zero;
 *  -222222222 margin of error could not be computed.
 */
const real = (value: unknown): number | null => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
};
const TOP_CODED_MARGIN = -333333333;
const CONTROLLED_MARGIN = -555555555;

/**
 * ACS 5-year median gross rent by bedrooms (table B25031) for a ZIP Code Tabulation Area.
 * Gross rent includes utilities. Returns null when Census has no estimate for that ZIP and size.
 */
export async function fetchCensusRent(
  zip: string,
  bedrooms: number,
  apiKey: string,
  fetchImpl: typeof fetch,
  cache: Cache,
  now: Date,
): Promise<CensusRent | null> {
  const v = variableFor(bedrooms);
  const safeUrl = `https://api.census.gov/data/${ACS_YEAR}/acs/acs5?get=NAME,${v}E,${v}M&for=zip%20code%20tabulation%20area:${zip}`;

  let body = cache.get(safeUrl, now.getTime());
  if (body === undefined) {
    const response = await fetchImpl(`${safeUrl}&key=${encodeURIComponent(apiKey)}`);
    // A bad or missing key makes Census redirect to an HTML page, so check for JSON.
    if (!response.ok || !(response.headers.get("content-type") ?? "").includes("json")) {
      throw new RentSourceError(`Census returned ${response.status} (is CENSUS_API_KEY valid?).`);
    }
    body = await response.json();
    cache.set(safeUrl, body, now.getTime());
  }
  if (!Array.isArray(body) || body.length < 2 || !Array.isArray(body[1])) return null;
  const header = body[0] as string[];
  const row = body[1] as unknown[];
  const median = real(row[header.indexOf(`${v}E`)]);
  if (median === null) return null;
  const rawMargin = Number(row[header.indexOf(`${v}M`)]);
  return {
    medianGrossRent: median,
    marginOfError: rawMargin === CONTROLLED_MARGIN ? 0 : real(rawMargin),
    topCoded: rawMargin === TOP_CODED_MARGIN,
    dataYear: `ACS 5-year ${ACS_YEAR - 4}-${ACS_YEAR}`,
    url: safeUrl,
    retrievedAt: now.toISOString(),
  };
}
