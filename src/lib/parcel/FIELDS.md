# Fulton County Tax Parcels layer: field map

Layer: https://gismaps.fultoncountyga.gov/arcgispub/rest/services/OpenData/Tax_Parcels/MapServer/0
(inspected 2026-12-11; 373,878 parcels; max 2000 records per query)

| What we need | Layer field | Notes |
| --- | --- | --- |
| Parcel ID | `ParcelID` | e.g. `14 007700060649` |
| Address | `Address` | Upper case, e.g. `167 PEACHTREE ST SW`. No city or ZIP |
| Owner | `Owner` | Public record. Owner mailing address is `OwnerAddr1/2` |
| Tax district | `TaxDist` | e.g. `05W`; joins to the millage table (Day 2) |
| Assessed value | **not in this layer** | The layer has no value fields at all. `Parcel.assessedValue` is `null` until Day 2 adds another source |
| Appraised value | **not in this layer** | Same as above |
| Living units | `LivUnits` | 1 for a single-family home |
| Property class | `ClassCode` (also `LUCode` land use code) | `R3` is residential; `C3` is commercial |
| Also kept | `TaxYear`, `ExCode`, `LandAcres` | `ExCode` is the exemption code, e.g. `HA01S` = homestead |

Other fields exist (address parts, subdivision, neighborhood, shape) and are not used.
