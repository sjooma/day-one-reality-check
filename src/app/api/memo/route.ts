import { lookupMillage } from "@/lib/millage/lookup";
import { looksLikeParcelId, lookupParcels, ParcelLookupError } from "@/lib/parcel/lookup";
import { getRentEstimate } from "@/lib/rent/estimate";
import { DEAL_DEFAULTS } from "@/lib/defaults";
import { buildMemo } from "@/lib/underwriting/memo";

/**
 * GET /api/memo?parcelId=14 001700030389&price=450000[&bedrooms=3][&zip=30308][&insuranceQuote=1800]
 * Returns the whole underwriting result as JSON, every number with its source.
 */
export async function GET(request: Request) {
  const p = new URL(request.url).searchParams;
  const parcelIdInput = (p.get("parcelId") ?? "").trim();
  const price = Number(p.get("price") ?? "");
  const bedroomsRaw = p.get("bedrooms");
  const bedrooms = bedroomsRaw === null || bedroomsRaw.trim() === "" ? DEAL_DEFAULTS.bedrooms : Number(bedroomsRaw);
  const quoteRaw = p.get("insuranceQuote");
  const insuranceQuote = quoteRaw === null || quoteRaw.trim() === "" ? null : Number(quoteRaw);
  const zip = p.get("zip")?.trim() || undefined;

  if (!looksLikeParcelId(parcelIdInput)) {
    return Response.json({ error: "parcelId must be a Fulton County parcel ID, like 14 001700030389." }, { status: 400 });
  }
  if (!Number.isFinite(price) || price <= 0 || price > 100_000_000) {
    return Response.json({ error: "price must be a number above zero." }, { status: 400 });
  }
  if (!Number.isInteger(bedrooms) || bedrooms < 0 || bedrooms > 10) {
    return Response.json({ error: "bedrooms must be a whole number from 0 to 10." }, { status: 400 });
  }
  if (insuranceQuote !== null && (!Number.isFinite(insuranceQuote) || insuranceQuote < 0)) {
    return Response.json({ error: "insuranceQuote must be a number of dollars a year." }, { status: 400 });
  }

  try {
    const found = await lookupParcels(parcelIdInput);
    if (found.parcels.length !== 1) {
      return Response.json({ error: found.parcels.length === 0 ? "No Fulton County parcel matched that ID." : "More than one parcel matched that ID." }, { status: 422 });
    }
    const parcel = found.parcels[0];

    const rent = await getRentEstimate(
      { zip, address: parcel.address, bedrooms },
      { hudToken: process.env.HUD_API_TOKEN, censusKey: process.env.CENSUS_API_KEY },
    );
    if (!rent.ok) return Response.json({ error: rent.reason }, { status: 422 });

    const result = buildMemo({ parcel, price, bedrooms, millage: lookupMillage(parcel.taxDistrict), rent: rent.estimate, insuranceQuote });
    return result.ok ? Response.json(result.memo) : Response.json({ error: result.reason }, { status: 422 });
  } catch (error) {
    if (error instanceof ParcelLookupError) return Response.json({ error: error.message }, { status: 400 });
    return Response.json({ error: "Memo failed. Please try again." }, { status: 502 });
  }
}
