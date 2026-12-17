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
