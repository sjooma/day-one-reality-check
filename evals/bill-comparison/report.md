# Tax bill comparison: predicted vs actual 2025 bills

Generated 2026-12-14T12:05:39.565Z. Target from the plan: predicted tax within ±10% of the actual bill for most parcels.

**Method A (what the product does):** 40% of the sale price × the district's 2025 millage.
**Method B (control):** the county's own 2025 assessed value × the same millage. It removes the question of whether the county reassessed to the sale price, so it tests the millage table on its own.

| Method | Parcels scored | Mean absolute error | Within ±10% | Median error (+ = we over-predict) |
| --- | --- | --- | --- | --- |
| A: from sale price | 10 | 26.7% | 50% | +5.2% |
| B: from county value | 10 | 28.6% | 50% | -6.7% |

10 rows read; 10 scored; 0 not scored.

**Reading this:** Even with the county's own assessed value the predictions miss. Suspect the rates: check the Fairburn, Atlanta-schools and special-district items in src/lib/millage/README.md, starting with the rows with the biggest error.

## Rows

"County value vs price" is the county's 2025 assessed value divided by 40% of the sale price. Below 1.00 means the county had not caught up to the sale price.

| Parcel | Status | Address (district) | Mills | Actual bill | A: from price (error) | B: from county value (error) | County value vs price | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 11 032601050057 | scored | 9330 COLONNADE TRL (57) | 29.861 | $31,784 | $33,444 (+5.2%) | $30,796 (-3.1%) | 0.92 |  |
| 11 077003171647 | scored | 405 CADELEIGH CT (57) | 29.861 | $5,713 | $6,390 (+11.9%) | $5,505 (-3.6%) | 0.86 |  |
| 11 102103630118 | scored | 201 SOUTHAMPTON CIR (57) | 29.861 | $17,506 | $25,680 (+46.7%) | $19,692 (+12.5%) | 0.77 |  |
| 11 065202682027 | scored | 5625 HILLGATE CROSSING (57) | 29.861 | $2,813 | $7,346 (+161.1%) | $7,285 (+159.0%) | 0.99 |  |
| 11 101103700939 | scored | 10790 HAWKHURST WAY (57) | 29.861 | $6,681 | $7,011 (+5.0%) | $6,154 (-7.9%) | 0.88 |  |
| 11 014200490033 | scored | 5429 BRIDGE POINTE DR (10) | 26.119 | $4,899 | $4,383 (-10.5%) | $3,033 (-38.1%) | 0.69 |  |
| 11 104103650690 | scored | 1120 VINTAGE CLUB DR (57) | 29.861 | $15,216 | $15,826 (+4.0%) | $14,356 (-5.7%) | 0.91 |  |
| 21 576112580472 | scored | 900 MAGNOLIA BLOSSOM CT (57) | 29.861 | $11,922 | $13,736 (+15.2%) | $9,450 (-20.7%) | 0.69 |  |
| 11 046201650520 | scored | 4730 HANSTEDT TRC (57) | 29.861 | $5,678 | $5,972 (+5.2%) | $4,103 (-27.7%) | 0.69 |  |
| 11 115004101104 | scored | 10762 GLENLEIGH DR (57) | 29.861 | $9,057 | $9,245 (+2.1%) | $8,365 (-7.6%) | 0.90 |  |

Sources: bills entered by hand from the Fulton County Tax Commissioner's tax bill search; assessed values from the county's value-history table; rates from src/lib/millage/data.ts.
