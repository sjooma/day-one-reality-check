# Limitations and what to fix next

Written 2026-12-16 from the eval report (`evals/REPORT.md`), the live runs on the owner's laptop and the build itself. Every claim here points at something measured or observed; where something was not measured, it says so.

## What the agent can't do (limitations)

**Scope**
- Fulton County, Georgia, single-family homes only. Other counties, multifamily, flood risk, code violations and anything about tenants are out of scope by design.
- It does not set rents or give advice. The memo is "not legal, tax or financial advice" and the critic blocks "you should buy" language.

**Tax**
- On the 10 backtest parcels the predicted tax is within ±10% of the real bill for **50%** (a miss against "most parcels"), with an average miss of 26.7%, and it leans **high** by 24.6%. Leaning high costs an investor a deal rather than money, but it is still a big error.
- The control (using the county's own 2025 value) is just as far off (28.6%), so the problem is not only the county being slow to reassess. The rates or the district mapping are still suspect (Atlanta Public Schools boundaries, Fairburn, special-district levies; see `src/lib/millage/README.md`).
- Two parcels explain much of the error: 5625 Hillgate Crossing (predicted about $7,300 against a real bill of $2,813, never re-checked) and 201 Southampton Cir (+46.7%).
- Only 10 of the 30 planned parcels exist, hand-typed from bills and chosen rather than sampled. The numbers are a first look, not a baseline.

**Rent**
- The range comes from two area statistics (HUD fair market rent and the Census median). It describes a typical home in the ZIP code, not this house. Its calibration against real investor rents has **not been measured**: no rents file exists yet.

**The memo writer and critic**
- The numbers come from code, but the sentences come from a language model, and a second model review checks them. In the three sample memos, two needed three attempts and still ended with the "review found a problem" warning. The tenant/protected-class check fired on both, apparently on the plain word "tenant".
- The critic catches the 5 planted errors, but the author wrote both the errors and the checks. It proves the checks work on those cases, not on every mistake a model could make. A rerun of the model review can differ.
- Each memo costs about $0.21 to $0.36 and takes about 25 to 45 seconds, measured on a laptop and a sandbox, not on Vercel production.

**Trust**
- **112 of 112** counted numbers in the 3 sample memos (100%) have source links that all load, but 76 of those depend on four Georgia law pages on Justia that refuse automated checks with a bot challenge; I opened them in a normal browser on 2026-12-17 and they load (list: `evals/hand-checked-links.json`). Counting only pages that load on their own, it is 36 of 112 (32.1%). The 3 prices a user types are left out of the count (no outside page possible; counting them it is 97.4%). Owner-set defaults link to their written record in `src/lib/defaults.ts` in the public repo, pinned to a commit. The HUD link that needed a key is fixed.
- The link check proves a page answers, not that it says what the memo claims.

**Running it**
- The daily cap needs an Upstash Redis account to be reliable. Without one, each server instance counts separately and the cap is only approximate on Vercel. No account has been created.
- When the prepaid AI credits run out, memo writing stops and visitors see "the AI credits are spent". Nothing alerts the owner.
- The investor review has **not been done**: no scores exist yet.

## What to fix next (in order, and why)

1. **Make the law-page links verifiable without a person (biggest remaining weakness in the trust numbers: 32.1% load on their own against 100%).**
   - Done: HUD's public fair-market-rent page is the source; owner defaults link to their written record; the typed price is left out of the count.
   - Done by hand: the four Justia law pages are confirmed in a browser and recorded. Better still: cite an official copy of the Georgia code that doesn't block automated checks.
   - Re-run `npm run eval:links` to confirm.
2. **Finish the tax backtest, then chase the error.** Add the remaining 20 real bills to `evals/bill-comparison/bills.csv` and re-run `npm run compare-bills`. Re-check the Hillgate Crossing bill. Then work through the largest misses to see whether the cause is the Atlanta schools rate, the district lookup, or a bill with an exemption or special levy. Any fix should come from a documented rule or rate, never from tuning to the score.
3. **Stop the "tenant" word from failing good memos.** Keep blocking tenant data and demographics, but allow neutral phrases such as "not a tenant's lease", with tests for both. In the latest run two of three memos still ended with the review warning (guarantee-or-advice wording and the protected-class check).
4. **Collect the two missing human inputs.** Get 5 or more real investor rents into `evals/investor-rents.csv` and three investors' scores into `evals/investor-review.md`, then run `npm run eval:report`. These are the only measures of whether the rent range and the memo help a real investor.
5. **Make the writer pass on the first try.** Two of three samples needed 3 attempts. Each retry costs about $0.07 and 8 seconds, and a memo that still fails shows a warning to the user. Read the failed attempts and fix the writer prompt.
6. **Run it in production before relying on the numbers.** Create the Upstash store (so the cap of 10 a day is real), then read run times and costs from Vercel logs for `/api/memo`, and add a spend alert or monthly limit in the Anthropic console so running out of credit is not a surprise.
7. **Widen the critic's test.** Add more planted errors written by someone other than the checks' author, including subtle ones (a wrong unit, a swapped case, a real number attached to the wrong claim).
