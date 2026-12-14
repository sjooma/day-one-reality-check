# Stop notes

One entry per working day: what is done, what is not, and the first thing to do next.

## Day 1 – 3 (written 2026-12-14)

### Done
- App scaffold (Next.js, TypeScript, Tailwind, Vitest) deployed on Vercel.
- Parcel lookup from Fulton County's public parcel layer. Hand check: 5 of 5 addresses matched parcel ID, tax district and appraised value (`evals/day1-parcel-check.md`).
- Millage table and tax worker with cited Georgia rules. Cities that bill separately are handled.
- Rent worker (HUD small-area rent + Census median rent, ZIP from the user or the Census geocoder).
- Underwriting math (payment, NOI, DSCR, cash-on-cash, three cases, maximum offer) and `/api/memo`, with sourced defaults. A Google Sheet outside check matched the app (1 cent rounding difference).
- Bill comparison on 10 real 2025 bills (PR 10 changes it to test the real tax worker).

### Not done / known problems
- Bill comparison: only 10 of 20 parcels. Latest numbers: 50% within ±10%, real tax inside our range 60%, we lean high by about 25%. Even the county's own value misses, so the rates are suspect.
- The Hillgate Crossing bill ($2,813 vs about $7,300 predicted) is not re-checked.
- Open rate doubts: Fairburn, Atlanta Public Schools, sub-district levies. 2026 rates are not final.
- Census has never been called live from the app, only from saved real responses. Not yet tested on a Vercel preview with both keys.
- Rent range not checked against real investor rents (needs 5 homes).
- Defaults differ from the plan table: vacancy 8% vs 5%, repairs 8% vs 5%, DSCR target 1.20 vs 1.25. Needs the owner's decision.
- The 3-sentence finding at the top of `evals/bill-comparison/report.md` is not written.
- Day 2 checkbox "parcel card shows a tax range with a Why list" not ticked until confirmed on Vercel.
- Not started: memo writer and critic (Day 4), user flow screens.

### First thing tomorrow
1. Merge PR 10 if CI is green, then add 10 more bills (prefer Atlanta, Sandy Springs, Johns Creek) and re-run `npm run compare-bills`.
2. Decide vacancy / repairs / DSCR target.
3. Check the Vercel preview of `/api/memo`.
