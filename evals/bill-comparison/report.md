# Tax bill comparison: predicted vs actual 2025 tax

Generated 2026-12-16T12:55:58.425Z. Target from the plan: predicted tax within ±10% of the actual tax for most parcels.

**Actual tax** is the sum of the real bill's tax lines (county, schools, city, bonds). Fees such as Atlanta's solid waste charge are left out.

**Method A (what the product does):** the tax worker (`estimateTax`) given only what an investor knows at listing time: the sale price and the county's value for the sale year. We compare its HIGH figure, the one the product says to underwrite. For cities that bill their own city tax, only county and school millage are compared, and those rows are labelled "county + school only".
**Method B (control, never an input to A):** the county's own 2025 assessed value × the same millage. It removes the question of whether the county reassessed to the sale price, so it tests the millage table on its own.

| Method | Parcels scored | Mean absolute error | Bias (+ = we lean high) | Within ±10% | Median error |
| --- | --- | --- | --- | --- | --- |
| A: tax worker, high | 10 | 26.7% | +24.6% | 50% | +5.2% |
| B: from county value (control) | 10 | 28.6% | +5.7% | 50% | -6.7% |

Real tax inside A's low-high range: 60% (10 rows).

10 rows read; 10 scored; 0 not scored.

**Reading this:** Even with the county's own assessed value the predictions miss. Suspect the rates: check the Fairburn, Atlanta-schools and special-district items in src/lib/millage/README.md, starting with the rows with the biggest error.

**Sample size:** 10 scored parcels. The plan calls 10 a smoke test and 30 the baseline, so this is a smoke test, not the baseline.

**Assessor gap** (county value vs 40% of price): median ratio 0.87, on average 17.0% below the price-implied value, 100% of parcels below 1.00 (10 parcels).

## Day 2 next to today

Day 2 is the committed report from the first 10-parcel run (committed report generated 2026-12-14T13:10:12.595Z). Today is this run. If the two columns differ on the same parcels, the cause is a code change or a county data update since Day 2, not a change to any rule, rate or default made to improve a score.

| Measure | Day 2 (10 parcels) | Today (10 parcels) |
| --- | --- | --- |
| Mean absolute error, A | 26.7% | 26.7% |
| Bias, A (+ = we lean high) | +24.6% | +24.6% |
| Within ±10%, A | 50% | 50% |
| Real tax inside A's range | 60% | 60% |
| Mean absolute error, B (control) | 28.6% | 28.6% |
| Median county value vs price (assessor gap) | 0.87 | 0.87 |


## Excluded parcels

None. Every row was scored.

## Rows

"County value vs price" is the county's 2025 assessed value divided by 40% of the sale price. Below 1.00 means the county had not caught up to the sale price.

| Parcel | Status | Address (district) | Mills | Actual tax | A: high (error) | A: range | Inside range? | B: county value (error) | County value vs price | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 11 032601050057 | scored | 9330 COLONNADE TRL (57) | 29.861 (all-in) | $31,784 | $33,444 (+5.2%) | $30,796 to $33,444 | yes | $30,796 (-3.1%) | 0.92 |  |
| 11 077003171647 | scored | 405 CADELEIGH CT (57) | 29.861 (all-in) | $5,713 | $6,390 (+11.9%) | $5,147 to $6,390 | yes | $5,505 (-3.6%) | 0.86 |  |
| 11 102103630118 | scored | 201 SOUTHAMPTON CIR (57) | 29.861 (all-in) | $17,506 | $25,680 (+46.7%) | $17,806 to $25,680 | no | $19,692 (+12.5%) | 0.77 |  |
| 11 065202682027 | scored | 5625 HILLGATE CROSSING (57) | 29.861 (all-in) | $2,813 | $7,346 (+161.1%) | $7,052 to $7,346 | no | $7,285 (+159.0%) | 0.99 |  |
| 11 101103700939 | scored | 10790 HAWKHURST WAY (57) | 29.861 (all-in) | $6,681 | $7,011 (+5.0%) | $6,698 to $7,011 | no | $6,154 (-7.9%) | 0.88 |  |
| 11 014200490033 | scored | 5429 BRIDGE POINTE DR (10) | 26.119 (county + school only) | $4,899 | $4,383 (-10.5%) | $3,305 to $4,383 | no | $3,033 (-38.1%) | 0.69 |  City of Alpharetta bills its own city tax, so only county and school millage were compared. |
| 11 104103650690 | scored | 1120 VINTAGE CLUB DR (57) | 29.861 (all-in) | $15,216 | $15,826 (+4.0%) | $12,597 to $15,826 | yes | $14,356 (-5.7%) | 0.91 |  |
| 21 576112580472 | scored | 900 MAGNOLIA BLOSSOM CT (57) | 29.861 (all-in) | $11,922 | $13,736 (+15.2%) | $10,260 to $13,736 | yes | $9,450 (-20.7%) | 0.69 |  |
| 11 046201650520 | scored | 4730 HANSTEDT TRC (57) | 29.861 (all-in) | $5,678 | $5,972 (+5.2%) | $4,832 to $5,972 | yes | $4,103 (-27.7%) | 0.69 |  |
| 11 115004101104 | scored | 10762 GLENLEIGH DR (57) | 29.861 (all-in) | $9,057 | $9,245 (+2.1%) | $7,765 to $9,245 | yes | $8,365 (-7.6%) | 0.90 |  |

Sources: bills entered by hand from the Fulton County Tax Commissioner's tax bill search; assessed values from the county's value-history table; rates from src/lib/millage/data.ts.
