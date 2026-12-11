import {
  ParcelLookupResultSchema,
  ParcelSchema,
  RawResponseSchema,
  type Parcel,
  type ParcelLookupResult,
} from "./schema";

export const LAYER_URL =
  "https://gismaps.fultoncountyga.gov/arcgispub/rest/services/OpenData/Tax_Parcels/MapServer/0";
export const MAX_RESULTS = 25;

/** Fulton parcel IDs look like "14 007700060649" or "09F 130001230158". */
const PARCEL_ID_PATTERN = /^\d{2}[A-Z]?[\s-]?\d{10,12}$/i;

export function looksLikeParcelId(input: string): boolean {
  return PARCEL_ID_PATTERN.test(input.trim());
}

/**
 * Turns what a person types ("167 Peachtree St SW, Atlanta, GA 30303") into the
 * county's format ("167 PEACHTREE ST SW"): drop the city/state/ZIP, upper-case,
 * strip punctuation, squeeze spaces.
 */
export function normalizeAddress(input: string): string {
  return input
    .split(",")[0]
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function sqlQuote(value: string): string {
  return `'${value.replace(/'/g, "''")}'`;
}

export function buildQueryUrl(input: string): { url: string; matchedBy: "address" | "parcelId" } {
  const params = new URLSearchParams({
    outFields: "*",
    returnGeometry: "false",
    resultRecordCount: String(MAX_RESULTS),
    orderByFields: "Address",
    f: "json",
  });
  let matchedBy: "address" | "parcelId";
  if (looksLikeParcelId(input)) {
    matchedBy = "parcelId";
    const squeezed = input.toUpperCase().replace(/[\s-]/g, "");
    // The county's SQL has no REPLACE(), so a % stands in for the space after the district.
    const [, district, number] = /^(\d{2}[A-Z]?)(\d{10,12})$/.exec(squeezed) ?? [];
    params.set("where", `ParcelID LIKE ${sqlQuote(`${district}%${number}`)}`);
  } else {
    matchedBy = "address";
    const address = normalizeAddress(input);
    // Starts-with match, so "167 PEACHTREE ST" also finds "167 PEACHTREE ST SW".
    params.set("where", `UPPER(Address) LIKE ${sqlQuote(address + "%")}`);
  }
  return { url: `${LAYER_URL}/query?${params.toString()}`, matchedBy };
}

export class ParcelLookupError extends Error {}

type FetchLike = (url: string) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

/**
 * Finds parcels by street address (or by pasted parcel ID). Returns every match.
 * `fetchImpl` is injectable so tests use saved responses and never hit the network.
 */
export async function lookupParcels(
  input: string,
  fetchImpl: FetchLike = (url) => fetch(url, { cache: "no-store" }),
  now: () => Date = () => new Date(),
): Promise<ParcelLookupResult> {
  const trimmed = input.trim();
  const isParcelId = looksLikeParcelId(trimmed);
  if (!isParcelId && !/^\d/.test(normalizeAddress(trimmed))) {
    throw new ParcelLookupError("Enter a street address that starts with the house number, or a parcel ID.");
  }

  const { url, matchedBy } = buildQueryUrl(trimmed);
  const response = await fetchImpl(url);
  if (!response.ok) {
    throw new ParcelLookupError(`The county service answered with an error (HTTP ${response.status}).`);
  }
  const body = await response.json();
  // ArcGIS reports some errors with HTTP 200 and an { error } body.
  if (body && typeof body === "object" && "error" in body) {
    throw new ParcelLookupError("The county service could not run that search.");
  }
  const raw = RawResponseSchema.parse(body);
  const retrievedAt = now().toISOString();

  const parcels: Parcel[] = raw.features.map(({ attributes: a }) =>
    ParcelSchema.parse({
      parcelId: a.ParcelID.trim(),
      taxYear: a.TaxYear ?? null,
      address: (a.Address ?? "").trim() || "(no address on record)",
      owner: a.Owner?.trim() || null,
      taxDistrict: a.TaxDist?.trim() || null,
      assessedValue: null,
      appraisedValue: null,
      livingUnits: a.LivUnits ?? null,
      propertyClass: a.ClassCode?.trim() || null,
      landUseCode: a.LUCode?.trim() || null,
      exemptionCode: a.ExCode?.trim() || null,
      landAcres: a.LandAcres ?? null,
      sourceUrl: url,
      retrievedAt,
    }),
  );

  return ParcelLookupResultSchema.parse({
    query: trimmed,
    matchedBy,
    parcels,
    truncated: raw.exceededTransferLimit === true || parcels.length >= MAX_RESULTS,
  });
}
