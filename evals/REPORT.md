# Day-One Reality Check: eval report

Generated 2026-12-17T13:26:07.378Z. Every metric below sits next to its target from the product spec ("How success is measured"). **PASS** and **MISS** are scored against a target the spec states. **NO TARGET IN SPEC** means the spec states none, so no pass or miss is invented. **NOT MEASURED** means the data is not in the repo yet; it is never counted as a pass.

## Summary: what passed, what missed, what to fix next

Written by the builder from the results below; the owner can edit this file (`evals/REPORT-summary.md`) and re-run `npm run eval:report`.

**What passed.** The critic caught all 5 planted errors with no false alarm on the clean memo. A memo takes about 26 seconds at the median and 43 seconds at the slowest logged run, well under the 2-minute target, at an average cost of about 25 cents.

**What missed.**
- **Tax accuracy:** only half of the 10 parcels land within ±10% of the real bill (target: most), and the app leans high by about 25% on average. One parcel (5625 Hillgate Crossing: real bill $2,813, predicted about $7,300) drives much of the error and has not been re-checked against its bill.
- **Source links:** 112 of 112 counted numbers have a source link that works (100%; target: 100%), but that counts four Georgia law pages on Justia that refuse automated requests and that I opened in a normal browser on 2026-12-17. Counting only pages that load on their own, it is 36 of 112 (32.1%). The price a user types (3 numbers) is left out because it can never have an outside page; counting it, 97.4%. The link check proves a page answers, not that it says what the memo claims.

**What I changed after the first link check.** The first check found only 6 of 116 numbers with a working source link. On 2026-12-17, after seeing that gap, I had the HUD link fixed to point at HUD's public page and confirmed four Georgia law pages by hand in my own browser, and linked each owner-set default to its written record in the public repo; the checker now lists those pages and reports them separately from pages that load on their own. Nothing was changed to make a score look better: no rule, rate, default or check was touched.

**Since the last report.** Two of the three sample memos (Atlanta and South Fulton) ended with the review warning again after 3 attempts, this time over guarantee-or-advice wording and the protected-class check; Johns Creek passed. An earlier run had passed all three, so the writer's wording is not settled and one run proves little.

**Not measured yet.** The backtest has 10 parcels, not 30; rent calibration and the investor review have no data in the repo. None of these counts as a pass.

**What I would fix next, in order.**
1. **Make the law-page links verifiable without a person.** Done: HUD links its public page, owner defaults link to their record in the repo, and the typed price is left out. Left: the four Justia pages only a person has confirmed. Cite an official copy of the Georgia code that does not block automated checks, or keep re-confirming by hand.
2. **Stop the writer's wording from tripping the review.** Two of three samples ended with the review warning again (guarantee-or-advice wording, protected-class check). Fix it in the writer's instructions, not by loosening the checks.
3. **Add the other 20 bills and re-check Hillgate Crossing.** Until the backtest reaches 30 parcels the tax numbers are a first look. Then work the rate doubts (Atlanta Public Schools boundaries, Fairburn, special districts), starting with the largest misses, and decide whether the product should keep underwriting the high end when it leans this far high.
4. **Collect the rent and investor data.** Five real rents and three investors' scores would turn two "not measured" rows into real results.
5. **Connect the Upstash database and time a run on Vercel.** The daily cap is only reliable with it, and the speed numbers so far come from a development machine, not production.

## Scorecard

4 pass, 2 miss, 2 not measured, 4 with no target in the spec.

| Metric | Result | Target (spec) | Verdict |
| --- | --- | --- | --- |
| Tax: share within ±10% (10 parcels) | 50% of 10 | Most parcels (read as more than half) | MISS |
| Tax: MAPE (mean absolute error) | 26.7% | None in spec | NO TARGET IN SPEC |
| Tax: bias (+ = leans high) | +24.6% | None in spec | NO TARGET IN SPEC |
| Tax: real tax inside the predicted range | 60% of 10 | None in spec | NO TARGET IN SPEC |
| Tax: assessor gap (county value ÷ 40% of price, median) | 0.87 (100% of parcels below 1.00) | None in spec | NO TARGET IN SPEC |
| Rent: real rents inside the app's range | evals/investor-rents.csv does not exist yet | About 80% | NOT MEASURED |
| Critic: planted errors caught | 5 of 5 (false alarms on the clean memo: 0) | 5 of 5 | PASS |
| Trust: numbers whose source links work (3 memos) | 32.1% (36 of 112) | 100% | MISS |
| Speed: median run (15 logged runs) | 25.2 s | Under 2 minutes | PASS |
| Speed: slowest run | 42.6 s | Under 2 minutes | PASS |
| Cost: average per memo | $0.2350 | Cost per memo logged (no dollar target) | PASS |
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

The critic is run against 5 memos that each hide one planted error, and one clean memo. Run 2026-12-16T12:59:10.937Z.

- Planted errors caught: **5 of 5** (code checks and the sentence-by-sentence model review together).
- The model review failed the planted sentence itself in 4 of 4 cases where the error sits in a sentence; the code checks caught the rest.
- False alarms on the clean memo: 0.
- Cost of this run: $0.3704.

## Trust

Every number a memo page shows (the headline price and maximum offer, each figure in the writer's sentences, each cell of the cases table, each assumption) is traced to the web pages its sources point to. A number counts as having a **working source link** when it has at least one web page and every web page it points to loads. Checked 2026-12-17T13:25:35.653Z, from: the owner's MacBook (macOS), ordinary home internet, no proxy. A page "loads" if it answers with a success status when asked the way a reader's browser asks, with no keys or logins.

| Memo | Review | Numbers | With a working link | With no web page at all |
| --- | --- | --- | --- | --- |
| 836 PONCE DE LEON TER NE | needed care | 39 | 39 | 0 |
| 405 CADELEIGH CT | passed | 37 | 37 | 0 |
| 900 MAGNOLIA BLOSSOM CT | needed care | 36 | 36 | 0 |

- Numbers checked: 112 (left out: 3 price(s) typed by the user, which have no outside page; counting them too, 97.4% have a working link). With at least one web page: 112. With a working link: **112** (100.0%). Of those, 76 depend on a page that refuses automated requests but that a person opened in a browser; counting only pages that load on their own, the figure is 36 (32.1%). Pages confirmed by hand: https://law.justia.com/codes/georgia/title-48/chapter-5/article-1/section-48-5-2/ (2026-12-17); https://law.justia.com/codes/georgia/title-48/chapter-5/article-2/part-1/section-48-5-40/ (2026-12-17); https://law.justia.com/codes/georgia/2022/title-48/chapter-5/article-1/section-48-5-9/ (2026-12-17).
- 20 different web pages were requested.
- Sample memos that ended with the review warning (the memo is shown with a visible warning, as designed): 836 PONCE DE LEON TER NE (after 3 attempts: guarantee-or-advice in flags[0], protected-class in flags[6]); 900 MAGNOLIA BLOSSOM CT (after 3 attempts: guarantee-or-advice in flags[0], protected-class in flags[1]).

- 0 number(s) point only at sources that have no web page (owner-set defaults, the user's own input, or the calculation itself). Their in-page "Sources" entry still shows where the value came from, but there is no outside page to open. 
- Every web page requested loaded.

## Speed and cost

From the cost line the app logs for every memo (model calls, tokens, dollars, seconds). Dollars are tokens × the price in `src/lib/memo/usage.ts`. Times are the model steps plus checking; the county, tax and rent lookups add about 2 more seconds.

- Median run: **25.2 s**. Slowest: **42.6 s** (Atlanta example, 836 Ponce De Leon Ter NE). Target: under 2 minutes (120 s).
- Average cost per memo: **$0.2350** over 15 logged runs.

| Run | Time | Model calls | Cost | Where it was logged |
| --- | --- | --- | --- | --- |
| Sample: 405 CADELEIGH CT | 21.8 s | 3 | $0.2108 | npm run eval:samples, 2026-12-17 |
| Sample: 405 CADELEIGH CT | 22.6 s | 3 | $0.2199 | npm run eval:samples, 2026-12-17 |
| Sample: 405 CADELEIGH CT | 23.0 s | 3 | $0.2131 | npm run eval:samples, 2026-12-16 |
| Johns Creek example, 405 Cadeleigh Ct | 23.6 s | 3 | $0.2107 | cost line in live-johns-creek.md at commit bd9cf6a (2026-12-16) |
| Sample: 900 MAGNOLIA BLOSSOM CT | 23.9 s | 3 | $0.2170 | npm run eval:samples, 2026-12-17 |
| Johns Creek example, 405 Cadeleigh Ct | 24.8 s | 3 | $0.2102 | cost line in live-johns-creek.md at commit de01851 (2026-12-16) |
| Sample: 836 PONCE DE LEON TER NE | 25.1 s | 3 | $0.2315 | npm run eval:samples, 2026-12-17 |
| Sample: 900 MAGNOLIA BLOSSOM CT | 25.2 s | 3 | $0.2239 | npm run eval:samples, 2026-12-16 |
| Sample: 836 PONCE DE LEON TER NE | 25.6 s | 3 | $0.2232 | npm run eval:samples, 2026-12-16 |
| Atlanta example, 836 Ponce De Leon Ter NE | 26.4 s | 3 | $0.2117 | cost line in live-atlanta.md at commit bd9cf6a (2026-12-16) |
| Sample: 900 MAGNOLIA BLOSSOM CT | 27.8 s | 3 | $0.2227 | npm run eval:samples, 2026-12-17 |
| Sample: 836 PONCE DE LEON TER NE | 30.7 s | 3 | $0.2145 | npm run eval:samples, 2026-12-17 |
| Johns Creek example, 405 Cadeleigh Ct | 31.6 s | 4 | $0.2749 | cost line in live-johns-creek.md at commit 8302b6a (2026-12-15) |
| Atlanta example, 836 Ponce De Leon Ter NE | 36.2 s | 4 | $0.2851 | cost line in live-atlanta.md at commit 8302b6a (2026-12-15) |
| Atlanta example, 836 Ponce De Leon Ter NE | 42.6 s | 5 | $0.3551 | cost line in live-atlanta.md at commit de01851 (2026-12-16) |

## Investor review

Not measured: `evals/investor-review.md` does not exist yet. Copy `evals/investor-review.template.md`, fill in the scores from the three investors ("Investor A", "Investor B", "Investor C"; no names), then run `npm run eval:report`.

## Limitations

### Of this evaluation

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
- **More on what the agent cannot do, and what to fix next, is in `docs/LIMITATIONS-AND-NEXT-STEPS.md`.**

### Of the agent itself

- **Fulton County only, single-family rentals only.** Other counties, multifamily, condos, flood risk and code violations are out of scope. A parcel the county layer cannot find, or a tax district with no rate in the table, stops the run with an error.
- **The tax figure is a range built on an assumption.** It assumes the county will reassess toward the sale price, which Georgia law allows but does not require in year one. The backtest shows the high figure leaning high (see the tax section), and the open rate doubts above can move the answer.
- **The rent range is an area figure, not the house.** It comes from HUD and Census statistics for the ZIP code. It cannot see condition, a renovated kitchen, a bad street or the actual lease, and it is a range of two sources, not a market comp.
- **Insurance, vacancy, repairs, capital expenses, management and the targets are starting assumptions.** The owner approved them as defaults; they are not measured for the property. The memo prints who set each one, and the user can only replace insurance with a quote.
- **The memo writer can still use wording the checks dislike.** The model never types a number, and a code check plus a model review read every sentence, but sentences can still fail. After three attempts the memo is shown with a visible warning, as designed. It is not advice, and the memo says so.
- **It depends on outside services.** The county, HUD, Census and the model provider can be slow, down or out of credit; the app shows what happened and what to try, but it cannot write a memo without them. The prepaid model credit and the daily memo cap (default 10) limit how many memos it can write.
- **The daily cap is only reliable with an Upstash database connected.** Without it the count lives in each server's memory and is approximate.
- **It never uses tenant, applicant or protected-class data and does not set rents.** That is a rule, so it will not answer questions about who might rent the home or what rent to charge.

## How to reproduce

```bash
npm install
npm run compare-bills    # tax backtest (needs internet; free)
npm run eval:critic      # planted errors (needs ANTHROPIC_API_KEY; costs money)
npm run eval:samples     # writes 3 sample memos (needs ANTHROPIC_API_KEY, HUD_API_TOKEN, CENSUS_API_KEY; costs money)
npm run eval:links       # checks every source link in those memos (free)
npm run eval:report      # rebuilds this file (reads evals/investor-rents.csv and evals/investor-review.md if present)
```
