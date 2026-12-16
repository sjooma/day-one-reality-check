# Day-One Reality Check: eval report

Generated 2026-12-16T12:55:58.753Z. Every metric below sits next to its target from the product spec ("How success is measured"). **PASS** and **MISS** are scored against a target the spec states. **NO TARGET IN SPEC** means the spec states none, so no pass or miss is invented. **NOT MEASURED** means the data is not in the repo yet; it is never counted as a pass.

## Scorecard

3 pass, 1 miss, 4 not measured, 4 with no target in the spec.

| Metric | Result | Target (spec) | Verdict |
| --- | --- | --- | --- |
| Tax: share within ±10% (10 parcels) | 50% of 10 | Most parcels (read as more than half) | MISS |
| Tax: MAPE (mean absolute error) | 26.7% | None in spec | NO TARGET IN SPEC |
| Tax: bias (+ = leans high) | +24.6% | None in spec | NO TARGET IN SPEC |
| Tax: real tax inside the predicted range | 60% of 10 | None in spec | NO TARGET IN SPEC |
| Tax: assessor gap (county value ÷ 40% of price, median) | 0.87 (100% of parcels below 1.00) | None in spec | NO TARGET IN SPEC |
| Rent: real rents inside the app's range | evals/investor-rents.csv does not exist yet | About 80% | NOT MEASURED |
| Critic: planted errors caught | no results file (run npm run eval:critic) | 5 of 5 | NOT MEASURED |
| Trust: numbers whose source links work | no results file (run npm run eval:samples, then npm run eval:links) | 100% | NOT MEASURED |
| Speed: median run (6 logged runs) | 29.0 s | Under 2 minutes | PASS |
| Speed: slowest run | 42.6 s | Under 2 minutes | PASS |
| Cost: average per memo | $0.2579 | Cost per memo logged (no dollar target) | PASS |
| Investor review | evals/investor-review.md does not exist yet | None in spec | NOT MEASURED |

How the targets are read: "most parcels" is more than half; "about 80%" is 70% to 90%; "under 2 minutes" is under 120 seconds. These readings are the report's, stated here so they can be argued with.

## Tax backtest

Predicted post-purchase tax (what the product tells an investor to underwrite: the tax worker's high figure, given only the sale price and the county's value for the sale year) against the real 2025 bill, from `evals/bill-comparison/bills.csv`. Bills were entered by hand from the Fulton County Tax Commissioner's bill search. Generated 2026-12-16T12:55:58.425Z.

**Sample size:** 10 scored parcels of 10 read. The plan calls 10 a smoke test and 30 the baseline, so this run is **not** the 30-parcel baseline.

### Day 2 next to today

Day 2 is the committed first run (committed report generated 2026-12-14T13:10:12.595Z). A difference on the same parcels would come from a code change or a county data update, never from a rule, rate or default changed to improve a score.

| Measure | Day 2 (10 parcels) | Today (10 parcels) |
| --- | --- | --- |
| Share within ±10% | 50% | 50% |
| MAPE | 26.7% | 26.7% |
| Bias (+ = leans high) | +24.6% | +24.6% |
| Real tax inside the range | 60% | 60% |
| Assessor gap (median county value ÷ 40% of price) | 0.87 | 0.87 |
| Control (B: county's own value), MAPE | 28.6% | 28.6% |

### One row per parcel

"Assessor gap" is the county's 2025 assessed value divided by 40% of the sale price; below 1.00 means the county had not caught up to the price.

| Parcel | Status | Address (district) | Actual tax | Predicted high (error) | Predicted range | Inside range? | Assessor gap | Note |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 11 032601050057 | scored | 9330 COLONNADE TRL (57) | $31,784 | $33,444 (+5.2%) | $30,796 to $33,444 | yes | 0.92 |  |
| 11 077003171647 | scored | 405 CADELEIGH CT (57) | $5,713 | $6,390 (+11.9%) | $5,147 to $6,390 | yes | 0.86 |  |
| 11 102103630118 | scored | 201 SOUTHAMPTON CIR (57) | $17,506 | $25,680 (+46.7%) | $17,806 to $25,680 | no | 0.77 |  |
| 11 065202682027 | scored | 5625 HILLGATE CROSSING (57) | $2,813 | $7,346 (+161.1%) | $7,052 to $7,346 | no | 0.99 |  |
| 11 101103700939 | scored | 10790 HAWKHURST WAY (57) | $6,681 | $7,011 (+5.0%) | $6,698 to $7,011 | no | 0.88 |  |
| 11 014200490033 | scored | 5429 BRIDGE POINTE DR (10) | $4,899 | $4,383 (-10.5%) | $3,305 to $4,383 | no | 0.69 | County + school millage only (city bills separately). |
| 11 104103650690 | scored | 1120 VINTAGE CLUB DR (57) | $15,216 | $15,826 (+4.0%) | $12,597 to $15,826 | yes | 0.91 |  |
| 21 576112580472 | scored | 900 MAGNOLIA BLOSSOM CT (57) | $11,922 | $13,736 (+15.2%) | $10,260 to $13,736 | yes | 0.69 |  |
| 11 046201650520 | scored | 4730 HANSTEDT TRC (57) | $5,678 | $5,972 (+5.2%) | $4,832 to $5,972 | yes | 0.69 |  |
| 11 115004101104 | scored | 10762 GLENLEIGH DR (57) | $9,057 | $9,245 (+2.1%) | $7,765 to $9,245 | yes | 0.90 |  |

### Excluded parcels

None. Every row read was scored.

Parcels that were never added to the file are not listed here because the report cannot know about them. The file holds 10; the plan's baseline needs 30.

## Rent calibration

Not measured: `evals/investor-rents.csv` does not exist yet. Copy `evals/investor-rents.template.csv`, add investors' real rents (address, bedrooms, actual rent; no tenant details), then run `npm run eval:report`.

## Critic

Not measured: no results file. Run `npm run eval:critic` (it calls the Anthropic API and costs money).

## Trust

Not measured: no results file. Run `npm run eval:samples` (paid) and then `npm run eval:links`.

## Speed and cost

From the cost line the app logs for every memo (model calls, tokens, dollars, seconds). Dollars are tokens × the price in `src/lib/memo/usage.ts`. Times are the model steps plus checking; the county, tax and rent lookups add about 2 more seconds.

- Median run: **29.0 s**. Slowest: **42.6 s** (Atlanta example, 836 Ponce De Leon Ter NE). Target: under 2 minutes (120 s).
- Average cost per memo: **$0.2579** over 6 logged runs.

| Run | Time | Model calls | Cost | Where it was logged |
| --- | --- | --- | --- | --- |
| Johns Creek example, 405 Cadeleigh Ct | 23.6 s | 3 | $0.2107 | cost line in live-johns-creek.md at commit bd9cf6a (2026-12-16) |
| Johns Creek example, 405 Cadeleigh Ct | 24.8 s | 3 | $0.2102 | cost line in live-johns-creek.md at commit de01851 (2026-12-16) |
| Atlanta example, 836 Ponce De Leon Ter NE | 26.4 s | 3 | $0.2117 | cost line in live-atlanta.md at commit bd9cf6a (2026-12-16) |
| Johns Creek example, 405 Cadeleigh Ct | 31.6 s | 4 | $0.2749 | cost line in live-johns-creek.md at commit 8302b6a (2026-12-15) |
| Atlanta example, 836 Ponce De Leon Ter NE | 36.2 s | 4 | $0.2851 | cost line in live-atlanta.md at commit 8302b6a (2026-12-15) |
| Atlanta example, 836 Ponce De Leon Ter NE | 42.6 s | 5 | $0.3551 | cost line in live-atlanta.md at commit de01851 (2026-12-16) |

## Investor review

Not measured: `evals/investor-review.md` does not exist yet. Copy `evals/investor-review.template.md`, fill in the scores from the three investors ("Investor A", "Investor B", "Investor C"; no names), then run `npm run eval:report`.

## Limitations

- **The tax backtest is not yet the 30-parcel baseline.** It has 10 scored parcels. With so few, one parcel moves the share within ±10% by 10 points, so treat every tax percentage as a first look.
- **The tax backtest uses hand-entered bills.** Each actual bill was read from the Tax Commissioner's bill search and the tax lines added up by hand; a typing slip would show up as a model error. Fees such as Atlanta's solid waste charge are left out by rule.
- **The parcels were chosen, not sampled.** They are 2024 investor-style sales, mostly in Atlanta, Sandy Springs and Johns Creek, with no homestead exemption. The result says nothing about owner-occupied homes, other cities or other years. Parcels in cities that bill their own city tax (for example Alpharetta) are compared on county and school millage only.
- **Method A reads the county value for the sale year.** That is a fair stand-in for what the seller's value looked like when the home was listed, but a real investor would be looking at the current year's value, which can differ.
- **Open rate doubts remain** (Fairburn, Atlanta Public Schools boundaries, special-district levies; see `src/lib/millage/README.md`). The control (Method B) cannot separate a wrong rate from a wrong value when both are off.
- **Rent calibration is tiny or missing.** A handful of real rents is not a calibration test: with 5 rents each one is 20 points. The app's range is built from two area statistics (HUD and Census), so it describes a typical home in the ZIP code, not a particular house.
- **The critic's test is the author's own.** The five planted errors were written by the same team that wrote the checks, so catching all five shows the checks work on those cases, not on every error a writer could make. The model review is also not deterministic; a rerun can differ.
- **The link check proves a page answers, not that it says what the memo claims.** It also runs from one computer on one day. Some sources have no web page (defaults, the calculation, the user's own input), which this metric counts against the 100% target rather than hiding.
- **Speed and cost come from runs on a development computer and in a sandbox, not from production.** Real traffic on Vercel may be slower or faster. Dollar costs use the price in `src/lib/memo/usage.ts` as of its listed date.
- **The investor review is a few people reading a few memos.** Even when filled in, three scores are an impression, not a measurement, and the investors were not blinded to the product's existence.
- **No rule, rate or default was changed to improve any score in this report.** Where a number looks bad, it is shown as it is.

## How to reproduce

```bash
npm install
npm run compare-bills    # tax backtest (needs internet; free)
npm run eval:critic      # planted errors (needs ANTHROPIC_API_KEY; costs money)
npm run eval:samples     # writes 3 sample memos (needs ANTHROPIC_API_KEY, HUD_API_TOKEN, CENSUS_API_KEY; costs money)
npm run eval:links       # checks every source link in those memos (free)
npm run eval:report      # rebuilds this file (reads evals/investor-rents.csv and evals/investor-review.md if present)
```
