## Summary: what passed, what missed, what to fix next

Written by the builder from the results below; the owner can edit this file (`evals/REPORT-summary.md`) and re-run `npm run eval:report`.

**What passed.** The critic caught all 5 planted errors with no false alarm on the clean memo. A memo takes about 26 seconds at the median and 43 seconds at the slowest logged run, well under the 2-minute target, at an average cost of about 25 cents.

**What missed.**
- **Tax accuracy:** only half of the 10 parcels land within ±10% of the real bill (target: most), and the app leans high by about 25% on average. One parcel (5625 Hillgate Crossing: real bill $2,813, predicted about $7,300) drives much of the error and has not been re-checked against its bill.
- **Source links:** 83 of 113 numbers have a source link that works (73.5%; target: 100%). That counts four Georgia law pages on Justia that refuse automated requests but that I opened in a normal browser on 2026-12-17; counting only pages that load on their own, it is 7 of 113 (6.2%). The other 30 numbers (my own default assumptions and the price a user types) have no web page at all. The HUD link that needed a key is fixed: memos now link HUD's public rent page.

**What I changed after the first link check.** The first check found only 6 of 116 numbers with a working source link. On 2026-12-17, after seeing that gap, I had the HUD link fixed to point at HUD's public page and confirmed four Georgia law pages by hand in my own browser; the checker now lists those pages and reports them separately from pages that load on their own. Nothing was changed to make a score look better: no rule, rate, default or check was touched.

**Since the last report.** All three sample memos passed review this time (before, two ended with the review warning over the word "tenant"). Each still needed 2 attempts, and one run is not proof, so I would watch it.

**Not measured yet.** The backtest has 10 parcels, not 30; rent calibration and the investor review have no data in the repo. None of these counts as a pass.

**What I would fix next, in order.**
1. **Close the rest of the source-link gap.** Done: HUD now links its public page. Left: the 30 numbers with no web page (link each owner default to its written decision in the public repo, and decide whether the price a user types should count), and the law pages that only a person has confirmed (cite an official copy of the Georgia code that does not block automated checks, or keep re-confirming by hand).
2. **Watch the writer's use of the word "tenant".** All three samples passed this time, but each needed 2 attempts. If the warning comes back, fix it in the writer's instructions (say "the lease" or "renters' rent"), not by loosening the check.
3. **Add the other 20 bills and re-check Hillgate Crossing.** Until the backtest reaches 30 parcels the tax numbers are a first look. Then work the rate doubts (Atlanta Public Schools boundaries, Fairburn, special districts), starting with the largest misses, and decide whether the product should keep underwriting the high end when it leans this far high.
4. **Collect the rent and investor data.** Five real rents and three investors' scores would turn two "not measured" rows into real results.
5. **Connect the Upstash database and time a run on Vercel.** The daily cap is only reliable with it, and the speed numbers so far come from a development machine, not production.
