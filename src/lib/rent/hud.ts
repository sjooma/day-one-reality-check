import { HudResponseSchema } from "./schema";
import type { Cache } from "./cache";

/** The data address the app fetches. It needs a key, so a reader who opens it gets an "Unauthenticated" error. */
export const HUD_URL = "https://www.huduser.gov/hudapi/public/fmr/data/METRO12060M12060";
/** The page a reader can open to see where the figure comes from (HUD's public Small Area Fair Market Rent page, no key). This is the source link shown in memos. */
export const HUD_PUBLIC_URL = "https://www.huduser.gov/portal/datasets/fmr/smallarea/index.html";

/** HUD's column names by bedroom count. HUD publishes no column above 4 bedrooms. */
const COLUMNS = ["Efficiency", "One-Bedroom", "Two-Bedroom", "Three-Bedroom", "Four-Bedroom"] as const;

export type HudRent = { rent: number; fiscalYear: string; url: string; retrievedAt: string; usedBedrooms: number };

export class RentSourceError extends Error {}

/**
 * HUD's Small Area Fair Market Rent for a ZIP and bedroom count (Atlanta-Sandy Springs-Roswell uses SAFMR).
 * One call returns every ZIP, so the whole response is cached.
 * Returns null if HUD has no row for that ZIP.
 */
export async function fetchHudRent(
  zip: string,
  bedrooms: number,
  token: string,
  fetchImpl: typeof fetch,
  cache: Cache,
  now: Date,
): Promise<HudRent | null> {
  let body = cache.get(HUD_URL, now.getTime());
  if (body === undefined) {
    const response = await fetchImpl(HUD_URL, { headers: { Authorization: `Bearer ${token}` } });
    if (!response.ok) throw new RentSourceError(`HUD returned ${response.status}.`);
    body = await response.json();
    cache.set(HUD_URL, body, now.getTime());
  }
  const parsed = HudResponseSchema.safeParse(body);
  if (!parsed.success) throw new RentSourceError("HUD's response was not in the expected format.");

  const row = parsed.data.data.basicdata.find((r) => r.zip_code === zip);
  if (!row) return null;
  const usedBedrooms = Math.min(Math.max(bedrooms, 0), 4);
  const value = row[COLUMNS[usedBedrooms]];
  if (typeof value !== "number" || value <= 0) return null;
  return {
    rent: value,
    fiscalYear: String(parsed.data.data.year),
    url: HUD_PUBLIC_URL,
    retrievedAt: now.toISOString(),
    usedBedrooms,
  };
}
