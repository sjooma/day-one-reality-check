import { z } from "zod";

/**
 * One Fulton County tax parcel, in the shape the rest of the app uses.
 * Every parcel carries where it came from and when we fetched it.
 *
 * assessedValue and appraisedValue are null because Fulton's open Tax Parcels
 * layer does not contain them (see FIELDS.md). They are filled in on Day 2.
 */
export const ParcelSchema = z.object({
  parcelId: z.string().min(1),
  taxYear: z.number().int().nullable(),
  address: z.string().min(1),
  owner: z.string().nullable(),
  taxDistrict: z.string().nullable(),
  assessedValue: z.number().nullable(),
  appraisedValue: z.number().nullable(),
  livingUnits: z.number().int().nullable(),
  propertyClass: z.string().nullable(),
  landUseCode: z.string().nullable(),
  exemptionCode: z.string().nullable(),
  landAcres: z.number().nullable(),
  sourceUrl: z.string().url(),
  retrievedAt: z.string().datetime(),
});

export type Parcel = z.infer<typeof ParcelSchema>;

/** What the lookup returns: every parcel that matched, so the user can pick. */
export const ParcelLookupResultSchema = z.object({
  query: z.string(),
  matchedBy: z.enum(["address", "parcelId"]),
  parcels: z.array(ParcelSchema),
  /** True when the county had more matches than we returned. */
  truncated: z.boolean(),
});

export type ParcelLookupResult = z.infer<typeof ParcelLookupResultSchema>;

/** The raw record as the county sends it. Only fields we read are listed. */
export const RawFeatureSchema = z.object({
  attributes: z.object({
    ParcelID: z.string(),
    TaxYear: z.number().nullish(),
    Address: z.string().nullish(),
    Owner: z.string().nullish(),
    TaxDist: z.string().nullish(),
    LUCode: z.string().nullish(),
    ClassCode: z.string().nullish(),
    ExCode: z.string().nullish(),
    LivUnits: z.number().nullish(),
    LandAcres: z.number().nullish(),
  }),
});

export const RawResponseSchema = z.object({
  features: z.array(RawFeatureSchema),
  exceededTransferLimit: z.boolean().optional(),
});
