/** Reads and checks what the memo needs: a confirmed parcel ID, the asking price, and a few optional extras. */
import { DEAL_DEFAULTS } from "@/lib/defaults";
import { looksLikeParcelId } from "@/lib/parcel/lookup";

export type MemoInput = {
  parcelId: string;
  price: number;
  bedrooms: number;
  zip?: string;
  /** Insurance quote in dollars a year, or null to use our estimate. */
  insuranceQuote: number | null;
};

export type InputResult = { ok: true; input: MemoInput } | { ok: false; error: string };

/** `get` returns the raw text of one field (from a URL query or a JSON body), or null/undefined when it is missing. */
export function parseMemoInput(get: (key: string) => string | null | undefined): InputResult {
  const text = (key: string) => (get(key) ?? "").toString().trim();

  const parcelId = text("parcelId");
  if (!looksLikeParcelId(parcelId)) return { ok: false, error: "parcelId must be a Fulton County parcel ID, like 14 001700030389." };

  const price = Number(text("price"));
  if (!Number.isFinite(price) || price <= 0 || price > 100_000_000) return { ok: false, error: "price must be a number above zero." };

  const bedroomsText = text("bedrooms");
  const bedrooms = bedroomsText === "" ? DEAL_DEFAULTS.bedrooms : Number(bedroomsText);
  if (!Number.isInteger(bedrooms) || bedrooms < 0 || bedrooms > 10) return { ok: false, error: "bedrooms must be a whole number from 0 to 10." };

  const quoteText = text("insuranceQuote");
  const insuranceQuote = quoteText === "" ? null : Number(quoteText);
  if (insuranceQuote !== null && (!Number.isFinite(insuranceQuote) || insuranceQuote < 0 || insuranceQuote > 1_000_000)) {
    return { ok: false, error: "insuranceQuote must be a number of dollars a year." };
  }

  const zip = text("zip");
  if (zip !== "" && !/^\d{5}$/.test(zip)) return { ok: false, error: "zip must be 5 digits." };

  return { ok: true, input: { parcelId, price, bedrooms, zip: zip || undefined, insuranceQuote } };
}
