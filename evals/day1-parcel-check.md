# Day 1 outside check: app vs the assessor's property search

**Status: PARTLY CHECKED (by hand, 2026-12-13).** The assessor's site (qPublic) forbids automated lookups, so the owner of this project searched
the 5 addresses by hand. Parcel ID and tax district were compared. The appraised value could **not** be found on the assessor site for any address, so the
value comparison is still open. Nothing here was guessed.

Assessor search: https://qpublic.schneidercorp.com/Application.aspx?App=FultonCountyGA&Layer=Parcels&PageType=Search

## How to fill this in
1. Search each address (use the "Property address" box). Open the parcel.
2. Copy the parcel ID, tax district and appraised (fair market) value shown for the same year as the app (2026).
3. Mark Match = yes/no. Parcel IDs may differ only in spaces; compare the digits.
4. Anything that differs goes in Notes with what you saw. Do not edit the app columns.

## Results

| # | City | Address (app) | Parcel ID (app) | Tax district (app) | Appraised value (app) | Parcel ID (assessor) | Tax district (assessor) | Appraised value (assessor) | Match? / Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Atlanta | 836 Ponce De Leon Ter Ne | 14 001700030389 | 05 | $614,800 (2026) | 14 001700030389 | 05 | not found | IDs and district match; appraised value not found on assessor site, so not compared |
| 2 | Sandy Springs | 40 Serendipity | 06 036700020085 | 59 | $562,600 (2026) | 06 036700020085 | 59 | not found | IDs and district match; appraised value not found on assessor site, so not compared |
| 3 | Johns Creek | 215 Morton Creek Cir | 11 048501870485 | 57 | $469,100 (2026) | 11 048501870485 | 57 | not found | IDs and district match; appraised value not found on assessor site, so not compared |
| 4 | East Point | 3969 Washington Rd | 13 000200020017 | 20 | $191,800 (2026) | 13 000200020017 | 20 | not found | IDs and district match; appraised value not found on assessor site, so not compared |
| 5 | Roswell | 84 King St | 12 192103830485 | 45 | $275,400 (2026) | 12 192103830485 | 45 | not found | IDs and district match; appraised value not found on assessor site, so not compared |

Cities were chosen to span county-billed cities (Atlanta, Sandy Springs, Johns Creek) and separately-billed cities (East Point, Roswell).
Addresses are ordinary single-family parcels sampled from the county's open parcel layer; no owner names are recorded here.

## What to expect and watch for
- The app gets values from the county's value-history table, not the parcel layer (which has no values); see `src/lib/parcel/FIELDS.md`.
  If the assessor's value differs, note the tax year shown on its page.
- The app's tax district comes from the parcel layer's `TaxDist` field. The assessor site may show a longer code or the city name instead; record what you see.
- Total mills the app used for each (for reference only, not part of this check): Atlanta 40.909, Sandy Springs 30.850, Johns Creek 29.861, East Point 39.119, Roswell 31.068.

## Summary
- Parcel ID: 5 of 5 match the app.
- Tax district: 5 of 5 match the app (05, 59, 57, 20, 45).
- Appraised value: 0 of 5 compared. The assessor value was not found on any of the 5 pages, so the app's value-history numbers are unconfirmed.
- No misses to look for a pattern in. Next step: find where qPublic shows the appraised/fair-market value (often on the parcel's Valuation section, which may need a different tax year) and fill the column, or ask support@schneidergis.com.
