## Summary: what passed, what missed, what to fix next

Written by the builder from the results below; the owner can edit this file (`evals/REPORT-summary.md`) and re-run `npm run eval:report`.

**What passed.** The critic caught all 5 planted errors with no false alarm on the clean memo. A memo takes about 26 seconds at the median and 43 seconds at the slowest logged run, well under the 2-minute target, at an average cost of about 25 cents.

**What missed.**
- **Tax accuracy:** only half of the 10 parcels land within ±10% of the real bill (target: most), and the app leans high by about 25% on average. One parcel (5625 Hillgate Crossing: real bill $2,813, predicted about $7,300) drives much of the error and has not been re-checked against its bill.
- **Source links:** only 6 of 116 numbers have a source link that works (target: 100%). One HUD link needs a key, so a reader gets an error, and it fails most numbers. Three law-page links refuse automated requests.

**Not measured yet.** The backtest has 10 parcels, not 30; rent calibration and the investor review have no data in the repo. None of these counts as a pass.

**What I would fix next, in order.**
1. **Point the HUD source at a public page.** The memo links to HUD's key-protected API address. Link the public Small Area Fair Market Rent page (or the data file) instead, and keep the API address only as the place the data was fetched. This alone would lift the link score the most. Then confirm the three law-page links open in a normal browser, or cite another official copy of the Georgia code.
2. **Stop the writer from using the word "tenant".** Two of three sample memos ended with the review warning because the protected-class check fires on that word. Fix it in the writer's instructions (say "the lease" or "renters' rent"), not by loosening the check.
3. **Add the other 20 bills and re-check Hillgate Crossing.** Until the backtest reaches 30 parcels the tax numbers are a first look. Then work the rate doubts (Atlanta Public Schools boundaries, Fairburn, special districts), starting with the largest misses, and decide whether the product should keep underwriting the high end when it leans this far high.
4. **Collect the rent and investor data.** Five real rents and three investors' scores would turn two "not measured" rows into real results.
5. **Connect the Upstash database and time a run on Vercel.** The daily cap is only reliable with it, and the speed numbers so far come from a development machine, not production.
