import { z } from "zod";

/** Where a number came from. Every rent figure carries at least one of these. */
export const RentSourceSchema = z.object({
  name: z.string(),
  /** The page or API address the figure came from. Never contains an API key. */
  url: z.string().url(),
  /** The year the data describes, as the source labels it (HUD: fiscal year; Census: ACS 5-year end year). */
  dataYear: z.string(),
  retrievedAt: z.string().datetime(),
});
export type RentSource = z.infer<typeof RentSourceSchema>;

export const RentFigureSchema = z.object({
  monthly: z.number().nonnegative(),
  sources: z.array(RentSourceSchema).min(1),
});

export const RentEstimateSchema = z.object({
  low: RentFigureSchema,
  mid: RentFigureSchema,
  high: RentFigureSchema,
  zip: z.string().regex(/^\d{5}$/),
  /** How the ZIP was found: typed by the user, or looked up from the address with the Census Geocoder. */
  zipMethod: z.enum(["user-typed", "census-geocoder"]),
  bedrooms: z.number().int().min(0),
  /** One plain-English sentence on how the range was built. */
  howBuilt: z.string(),
  caveats: z.array(z.string()),
  /** HUD's number alone, and the Census median alone, for transparency (null when that source had nothing). */
  hudRent: z.number().nullable(),
  censusMedianGrossRent: z.number().nullable(),
  censusMarginOfError: z.number().nullable(),
});
export type RentEstimate = z.infer<typeof RentEstimateSchema>;

export type RentResult =
  | { ok: true; estimate: RentEstimate }
  | { ok: false; reason: string };

/** HUD's SAFMR response. Only the parts we use. */
export const HudResponseSchema = z.object({
  data: z.object({
    year: z.union([z.string(), z.number()]),
    basicdata: z.array(
      z
        .object({ zip_code: z.string() })
        .catchall(z.union([z.number(), z.string(), z.null()])),
    ),
  }),
});

/** Census geocoder response, trimmed to the ZIP Code Tabulation Area. */
export const GeocoderResponseSchema = z.object({
  result: z.object({
    addressMatches: z.array(
      z.object({
        matchedAddress: z.string(),
        geographies: z.record(z.string(), z.array(z.record(z.string(), z.unknown()))),
      }),
    ),
  }),
});
