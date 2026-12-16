import {
  ParcelLookupResultSchema,
  ParcelSchema,
  RawHistoryResponseSchema,
  RawResponseSchema,
  type Parcel,
  type ParcelLookupResult,
  type ValueYear,
} from "./schema";

export const LAYER_URL =
  "https://gismaps.fultoncountyga.gov/arcgispub/rest/services/OpenData/Tax_Parcels/MapServer/0";
/** The county's per-parcel, per-year value table (2000 to now). Lives on a different server path. */
export const HISTORY_URL =
  "https://gismaps.fultoncountyga.gov/arcgispub2/rest/services/PropertyMapViewer/GlobalSearch/MapServer/2";
export const MAX_RESULTS = 25;
/** How many tax years of value history to fetch, counting the current one. */
export const HISTORY_YEARS = 3;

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

export function buildHistoryUrl(parcelIds: string[], currentYear: number): string {
  const params = new URLSearchParams({
    where: `ParcelID IN (${parcelIds.map(sqlQuote).join(", ")}) AND TaxYear >= ${currentYear - HISTORY_YEARS + 1}`,
    // Only value fields: no owner or other personal data is requested.
    outFields: "ParcelID,TaxYear,ApprValue,Assessed",
    returnGeometry: "false",
    orderByFields: "ParcelID,TaxYear",
    resultRecordCount: "2000",
    f: "json",
  });
  return `${HISTORY_URL}/query?${params.toString()}`;
}

/**
 * Fetches recent assessed/appraised values for these parcels, grouped by parcel ID.
 * Returns null if the value table can't be read: the parcel lookup still works, just without values.
 */
async function fetchValueHistory(
  parcelIds: string[],
  currentYear: number,
  fetchImpl: FetchLike,
): Promise<{ url: string; byParcel: Map<string, ValueYear[]> } | null> {
  if (parcelIds.length === 0) return null;
  const url = buildHistoryUrl(parcelIds, currentYear);
  try {
    const response = await fetchImpl(url);
    if (!response.ok) return null;
    const parsed = RawHistoryResponseSchema.safeParse(await response.json());
    if (!parsed.success) return null;
    const byParcel = new Map<string, ValueYear[]>();
    for (const { attributes: a } of parsed.data.features) {
      if (a.ApprValue === null || a.Assessed === null) continue;
      const id = a.ParcelID.trim();
      const years = byParcel.get(id) ?? [];
      years.push({ taxYear: a.TaxYear, appraisedValue: a.ApprValue, assessedValue: a.Assessed });
      byParcel.set(id, years);
    }
    for (const years of byParcel.values()) years.sort((x, y) => x.taxYear - y.taxYear);
    return { url, byParcel };
  } catch {
    return null;
  }
}

/** `kind` says whether the person's input was the problem ("input") or the county's service was ("service"). */
export class ParcelLookupError extends Error {
  constructor(message: string, readonly kind: "input" | "service" = "input") {
    super(message);
  }
}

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
    throw new ParcelLookupError(`The county service answered with an error (HTTP ${response.status}).`, "service");
  }
  const body = await response.json();
  // ArcGIS reports some errors with HTTP 200 and an { error } body.
  if (body && typeof body === "object" && "error" in body) {
    throw new ParcelLookupError("The county service could not run that search.", "service");
  }
  const raw = RawResponseSchema.parse(body);
  const retrievedAt = now().toISOString();
  const history = await fetchValueHistory(
    raw.features.map((f) => f.attributes.ParcelID.trim()),
    now().getUTCFullYear(),
    fetchImpl,
  );

  const parcels: Parcel[] = raw.features.map(({ attributes: a }) => {
    const valueHistory = history?.byParcel.get(a.ParcelID.trim()) ?? [];
    const latest = valueHistory.at(-1) ?? null;
    return ParcelSchema.parse({
      parcelId: a.ParcelID.trim(),
      taxYear: a.TaxYear ?? null,
      address: (a.Address ?? "").trim() || "(no address on record)",
      owner: a.Owner?.trim() || null,
      taxDistrict: a.TaxDist?.trim() || null,
      assessedValue: latest?.assessedValue ?? null,
      appraisedValue: latest?.appraisedValue ?? null,
      valueTaxYear: latest?.taxYear ?? null,
      valueHistory,
      valuesSourceUrl: latest && history ? history.url : null,
      livingUnits: a.LivUnits ?? null,
      propertyClass: a.ClassCode?.trim() || null,
      landUseCode: a.LUCode?.trim() || null,
      exemptionCode: a.ExCode?.trim() || null,
      landAcres: a.LandAcres ?? null,
      sourceUrl: url,
      retrievedAt,
    });
  });

  return ParcelLookupResultSchema.parse({
    query: trimmed,
    matchedBy,
    parcels,
    truncated: raw.exceededTransferLimit === true || parcels.length >= MAX_RESULTS,
  });
}
