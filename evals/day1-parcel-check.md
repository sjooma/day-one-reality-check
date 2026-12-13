# Day 1 outside check: app vs the assessor's property search

**Status: NOT YET CHECKED.** The "app" columns below were produced by this app on 2026-12-13.
The "assessor" columns are blank on purpose: the assessor's site (qPublic) is an interactive search that could not be read from the build
environment, and nothing here was guessed. Someone needs to look up each address by hand and fill in the right-hand side.

Assessor search: https://qpublic.schneidercorp.com/Application.aspx?App=FultonCountyGA&Layer=Parcels&PageType=Search

## How to fill this in
1. Search each address (use the "Property address" box). Open the parcel.
2. Copy the parcel ID, tax district and appraised (fair market) value shown for the same year as the app (2026).
3. Mark Match = yes/no. Parcel IDs may differ only in spaces; compare the digits.
4. Anything that differs goes in Notes with what you saw. Do not edit the app columns.

## Results

| # | City | Address (app) | Parcel ID (app) | Tax district (app) | Appraised value (app) | Parcel ID (assessor) | Tax district (assessor) | Appraised value (assessor) | Match? / Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Atlanta | 836 Ponce De Leon Ter Ne | 14 001700030389 | 05 | $614,800 (2026) |  |  |  |  |
| 2 | Sandy Springs | 40 Serendipity | 06 036700020085 | 59 | $562,600 (2026) |  |  |  |  |
| 3 | Johns Creek | 215 Morton Creek Cir | 11 048501870485 | 57 | $469,100 (2026) |  |  |  |  |
| 4 | East Point | 3969 Washington Rd | 13 000200020017 | 20 | $191,800 (2026) |  |  |  |  |
| 5 | Roswell | 84 King St | 12 192103830485 | 45 | $275,400 (2026) |  |  |  |  |

Cities were chosen to span county-billed cities (Atlanta, Sandy Springs, Johns Creek) and separately-billed cities (East Point, Roswell).
Addresses are ordinary single-family parcels sampled from the county's open parcel layer; no owner names are recorded here.

## What to expect and watch for
- The app gets values from the county's value-history table, not the parcel layer (which has no values); see `src/lib/parcel/FIELDS.md`.
  If the assessor's value differs, note the tax year shown on its page.
- The app's tax district comes from the parcel layer's `TaxDist` field. The assessor site may show a longer code or the city name instead; record what you see.
- Total mills the app used for each (for reference only, not part of this check): Atlanta 40.909, Sandy Springs 30.850, Johns Creek 29.861, East Point 39.119, Roswell 31.068.

## Summary
Not yet filled in. When done, add: how many of 5 matched on each field, and any pattern in the misses.
