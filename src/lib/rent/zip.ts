import { GeocoderResponseSchema } from "./schema";
import type { Cache } from "./cache";

/**
 * The county parcel layer has no ZIP. When the user didn't type one, ask the free Census Geocoder, which
 * matches a street address and reports the ZIP Code Tabulation Area (ZCTA) it falls in. A ZCTA is Census's
 * approximation of a ZIP, which is also the geography the ACS rent data uses.
 */
export async function lookupZip(
  address: string,
  fetchImpl: typeof fetch,
  cache: Cache,
  now: Date,
): Promise<string | null> {
  const url =
    "https://geocoding.geo.census.gov/geocoder/geographies/onelineaddress?" +
    new URLSearchParams({
      address: `${address}, GA`,
      benchmark: "Public_AR_Current",
      vintage: "Current_Current",
      layers: "all",
      format: "json",
    }).toString();

  let body = cache.get(url, now.getTime());
  if (body === undefined) {
    const response = await fetchImpl(url);
    if (!response.ok) return null;
    body = await response.json();
    cache.set(url, body, now.getTime());
  }
  const parsed = GeocoderResponseSchema.safeParse(body);
  if (!parsed.success) return null;
  const match = parsed.data.result.addressMatches[0];
  if (!match) return null;
  const zcta = match.geographies["2020 Census ZIP Code Tabulation Areas"]?.[0]?.["ZCTA5"];
  return typeof zcta === "string" && /^\d{5}$/.test(zcta) ? zcta : null;
}
