import { appCache, type Cache } from "./cache";
import { fetchCensusRent, type CensusRent } from "./census";
import { fetchHudRent, type HudRent } from "./hud";
import { RentEstimateSchema, type RentResult, type RentSource } from "./schema";
import { lookupZip } from "./zip";

export type RentInput = { zip?: string; address?: string; bedrooms: number };
export type RentDeps = {
  hudToken: string | undefined;
  censusKey: string | undefined;
  fetchImpl?: typeof fetch;
  cache?: Cache;
  now?: Date;
};

/** HUD and Census are called "far apart" when they differ by more than this share of the smaller one. */
export const DISAGREEMENT_LIMIT = 0.25;

const round = (n: number) => Math.round(n);

/**
 * A monthly rent range for a ZIP and bedroom count, from two public sources:
 *  - HUD's Small Area Fair Market Rent (a published benchmark, roughly the 40th percentile of local rents), and
 *  - Census ACS median gross rent (what renters actually pay, with utilities) with its margin of error.
 * When both exist: mid = average of the two; low = lower of HUD and (Census median minus its margin of error);
 * high = higher of HUD and (Census median plus its margin of error). With one source the range is that single number.
 * Uses no tenant data: both sources are area statistics.
 */
export async function getRentEstimate(input: RentInput, deps: RentDeps): Promise<RentResult> {
  const fetchImpl = deps.fetchImpl ?? fetch;
  const cache = deps.cache ?? appCache;
  const now = deps.now ?? new Date();

  if (!Number.isInteger(input.bedrooms) || input.bedrooms < 0 || input.bedrooms > 10) {
    return { ok: false, reason: "Enter a whole number of bedrooms, 0 or more." };
  }
  const caveats: string[] = [];

  let zip = input.zip?.trim() ?? "";
  let zipMethod: "user-typed" | "census-geocoder" = "user-typed";
  if (!/^\d{5}$/.test(zip)) {
    if (zip) return { ok: false, reason: "The ZIP code must be 5 digits." };
    if (!input.address) return { ok: false, reason: "Enter a ZIP code or an address." };
    const found = await lookupZip(input.address, fetchImpl, cache, now).catch(() => null);
    if (!found) return { ok: false, reason: "We could not find the ZIP code for that address. Type the ZIP code." };
    zip = found;
    zipMethod = "census-geocoder";
    caveats.push(`The ZIP code (${zip}) was looked up from the address with the Census Geocoder, not typed by you.`);
  }

  let hud: HudRent | null = null;
  let census: CensusRent | null = null;
  if (!deps.hudToken) caveats.push("HUD rent was skipped: no HUD_API_TOKEN is set.");
  else {
    try {
      hud = await fetchHudRent(zip, input.bedrooms, deps.hudToken, fetchImpl, cache, now);
      if (!hud) caveats.push(`HUD has no rent for ZIP ${zip}.`);
    } catch (e) {
      caveats.push(`HUD rent was unavailable: ${e instanceof Error ? e.message : "unknown error"}`);
    }
  }
  if (!deps.censusKey) caveats.push("Census rent was skipped: no CENSUS_API_KEY is set.");
  else {
    try {
      census = await fetchCensusRent(zip, input.bedrooms, deps.censusKey, fetchImpl, cache, now);
      if (!census) caveats.push(`Census has no rent estimate for ZIP ${zip} at ${input.bedrooms} bedrooms.`);
    } catch (e) {
      caveats.push(`Census rent was unavailable: ${e instanceof Error ? e.message : "unknown error"}`);
    }
  }
  if (!hud && !census) return { ok: false, reason: `No rent data could be found. ${caveats.join(" ")}` };

  const hudSource: RentSource | null = hud && {
    name: "HUD Small Area Fair Market Rent",
    url: hud.url,
    dataYear: `FY${hud.fiscalYear}`,
    retrievedAt: hud.retrievedAt,
  };
  const censusSource: RentSource | null = census && {
    name: "Census ACS median gross rent (table B25031)",
    url: census.url,
    dataYear: census.dataYear,
    retrievedAt: census.retrievedAt,
  };
  const all = [hudSource, censusSource].filter((s): s is RentSource => s !== null);

  if (census) caveats.push("Census gross rent includes utilities, so it runs higher than rent with tenant-paid utilities.");
  if (hud && hud.usedBedrooms !== input.bedrooms) {
    caveats.push(`HUD publishes no rent for ${input.bedrooms} bedrooms, so its ${hud.usedBedrooms}-bedroom figure was used.`);
  }
  if (census && !census.topCoded && census.marginOfError === null) caveats.push("Census gave no margin of error for this ZIP, so its range has no width.");
  if (census && census.marginOfError !== null && census.marginOfError > census.medianGrossRent * 0.25) {
    caveats.push("Census's margin of error is large here (few renters were surveyed), so the range is wide.");
  }

  let low: number, mid: number, high: number;
  let lowSources = all, highSources = all;
  let howBuilt: string;
  if (census?.topCoded) {
    // Census only says "at least this much". Use it as a floor for the high figure, never as an exact median.
    const floor = census.medianGrossRent;
    const base = hud ? round(hud.rent) : round(floor);
    low = mid = base;
    high = round(Math.max(base, floor));
    highSources = [censusSource!];
    howBuilt = hud
      ? `Low and middle are HUD's fair market rent ($${hud.rent.toLocaleString("en-US")}); high is Census's reported median of $${floor.toLocaleString("en-US")}, which is a floor because Census only says the median is that or more.`
      : `Census only says the median rent here is $${floor.toLocaleString("en-US")} or more, so that is a floor and the range has no real width.`;
    caveats.push(
      `Census says typical rent in ZIP ${zip} is $${floor.toLocaleString("en-US")} or more (the top of its scale), so the high figure is a minimum, not a ceiling` +
        (hud ? `, and HUD's figure may be too low.` : `.`),
    );
  } else if (hud && census) {
    const moe = census.marginOfError ?? 0;
    const cLow = Math.max(0, census.medianGrossRent - moe);
    const cHigh = census.medianGrossRent + moe;
    low = round(Math.min(hud.rent, cLow));
    high = round(Math.max(hud.rent, cHigh));
    mid = round((hud.rent + census.medianGrossRent) / 2);
    lowSources = [hud.rent <= cLow ? hudSource! : censusSource!];
    highSources = [hud.rent >= cHigh ? hudSource! : censusSource!];
    howBuilt = `Mid is the average of HUD's fair market rent ($${hud.rent.toLocaleString("en-US")}) and Census's median gross rent ($${census.medianGrossRent.toLocaleString("en-US")}); low and high stretch to cover HUD and Census's median plus or minus its margin of error.`;
    const gap = Math.abs(hud.rent - census.medianGrossRent) / Math.min(hud.rent, census.medianGrossRent);
    if (gap > DISAGREEMENT_LIMIT) {
      caveats.push(
        `HUD and Census differ by ${Math.round(gap * 100)}% (more than ${DISAGREEMENT_LIMIT * 100}%), so treat this range with extra care.`,
      );
    }
  } else if (hud) {
    low = mid = high = round(hud.rent);
    howBuilt = `Only HUD's fair market rent ($${hud.rent.toLocaleString("en-US")}) was available, so the range is that single number.`;
    caveats.push("Only one source was available, so there is no real range.");
  } else {
    const c = census!;
    const moe = c.marginOfError ?? 0;
    low = round(Math.max(0, c.medianGrossRent - moe));
    mid = round(c.medianGrossRent);
    high = round(c.medianGrossRent + moe);
    howBuilt = `Only Census's median gross rent ($${c.medianGrossRent.toLocaleString("en-US")}) was available, so the range is that median plus or minus its margin of error.`;
    caveats.push("Only one source was available.");
  }

  const estimate = RentEstimateSchema.parse({
    low: { monthly: low, sources: lowSources },
    mid: { monthly: mid, sources: all },
    high: { monthly: high, sources: highSources },
    zip,
    zipMethod,
    bedrooms: input.bedrooms,
    howBuilt,
    caveats,
    hudRent: hud?.rent ?? null,
    censusMedianGrossRent: census?.medianGrossRent ?? null,
    censusMarginOfError: census?.marginOfError ?? null,
  });
  return { ok: true, estimate };
}
