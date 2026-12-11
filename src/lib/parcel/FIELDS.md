# Fulton County Tax Parcels layer: field map

Layer: https://gismaps.fultoncountyga.gov/arcgispub/rest/services/OpenData/Tax_Parcels/MapServer/0
(inspected 2026-12-11; 373,878 parcels; max 2000 records per query)

| What we need | Layer field | Notes |
| --- | --- | --- |
| Parcel ID | `ParcelID` | e.g. `14 007700060649` |
| Address | `Address` | Upper case, e.g. `167 PEACHTREE ST SW`. No city or ZIP |
| Owner | `Owner` | Public record. Owner mailing address is `OwnerAddr1/2` |
| Tax district | `TaxDist` | e.g. `05W`; joins to the millage table (Day 2) |
| Assessed value | **not in this layer** | Comes from the value-history table below: `Assessed` |
| Appraised value | **not in this layer** | Comes from the value-history table below: `ApprValue` |
| Living units | `LivUnits` | 1 for a single-family home |
| Property class | `ClassCode` (also `LUCode` land use code) | `R3` is residential; `C3` is commercial |
| Also kept | `TaxYear`, `ExCode`, `LandAcres` | `ExCode` is the exemption code, e.g. `HA01S` = homestead |

Other fields exist (address parts, subdivision, neighborhood, shape) and are not used.

## Value-history table (assessed and appraised values)

Table: https://gismaps.fultoncountyga.gov/arcgispub2/rest/services/PropertyMapViewer/GlobalSearch/MapServer/2
(note `arcgispub2`, not `arcgispub`; inspected 2026-12-11)

One row per parcel per tax year, 2000 to 2026 (2026 has 373,306 rows). Fields we read:
`ParcelID`, `TaxYear`, `ApprValue` (appraised, i.e. fair market value), `Assessed`.
`Assessed` equals 40% of `ApprValue` (checked on 200 rows from 2025). We fetch the last 3 years.

Do **not** use this table's `FultonExmp` / `AtlExmp` for exemptions: they were empty on 8 of 8 parcels
the open layer marks as homestead (`ExCode` `HA01`). Use `ExCode` from the open Tax Parcels layer.
Assessed here is before exemptions, and these are the seller's values, not post-purchase values.

Not found (still needed later): actual tax bills (Tax Commissioner's site) and 2024 sale prices.
The `Tax/Tyler_YearlySales` layers only cover 2018 to 2022, and `Tax_ParcelCurrentDigest` is a 2018 snapshot.
