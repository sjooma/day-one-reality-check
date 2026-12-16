# Day-One Reality Check

**An AI underwriting assistant for small investors who buy single-family rental homes in Fulton County, Georgia.** Give it an address and an asking price. It rebuilds the numbers a seller hands you from public records (the property tax you will really pay after you buy, a rent range, insurance and loan cost) and tells you whether the deal still works and the most you should offer. Every number in the memo links to its source and the date it was retrieved. The math is plain tested code; the language model only writes the sentences, and a critic checks them.

**Live app: https://day-one-reality-check.vercel.app** (a memo takes about 30 seconds; the app writes at most 10 memos a day to keep costs down).

<img src="docs/screenshots/readme-memo-top.png" width="320" alt="Phone-width screenshot of a memo: verdict, maximum offer and key points, each figure linked to its source">

## How it works

It is a **workflow with a critic loop**, not a free-roaming agent. Code runs the steps in a fixed order; the model is used only where it is good (writing and checking sentences).

```mermaid
flowchart LR
  A[Form: address, price] --> B[You confirm the parcel]
  B --> C[Tax worker]
  B --> D[Rent worker]
  C --> E[Costs and the three cases]
  D --> E
  E --> F[Writer]
  F --> G{Critic}
  G -- fails, up to 2 retries --> F
  G -- passes --> H[Memo page with sources]
  G -- still failing --> I[Memo with a visible warning]
```

1. **Find and confirm the parcel.** Looks the address up in Fulton County's public parcel data and asks you to confirm the match before anything is computed.
2. **Tax worker.** Applies Georgia's rules (40% of fair market value, no homestead exemption for a rental, the county can reassess to your price) with the exact millage for the parcel's tax district. It returns a low-to-high range and the memo underwrites the high end. Rules and rates are cited in `src/lib/tax/` and `src/lib/millage/`.
3. **Rent worker.** A low, middle and high monthly rent from HUD Small Area Fair Market Rent and the Census ACS median rent for the ZIP code. No tenant data is used.
4. **Costs and cases.** Loan payment, net operating income, debt service coverage (DSCR) and cash-on-cash return for a base, a conservative and a downside case, plus the **maximum offer**: the highest price at which the conservative case meets both targets, found by search to the nearest $1,000. All of it is TypeScript with unit tests (`src/lib/underwriting/`), never model output. Defaults are listed in the memo with who set each one.
5. **Writer.** Claude writes the verdict, key points, case summaries, flags and assumptions, referring to every number by name (`{{maxOffer.price}}`). Code fills in the values, so the model can never type a number.
6. **Critic, in two layers.** Code checks (every number exists and has a source, no tenant or protected-class content, no rent-setting advice, no guarantees), then a model review of each sentence against the data. A failure goes back to the writer, at most 2 retries. If it still fails, the memo is shown with a visible warning that lists what failed.
7. **Memo page.** Verdict and maximum offer first, the three cases in a table, flags, assumptions, and a Sources list. Each figure links to its source. Built for a phone, with a progress list while it works, and plain-English errors that say what happened and what to try.

## Does it work? The eval summary

The full scorecard, with every metric next to its target and the misses left in, is in **[evals/REPORT.md](evals/REPORT.md)**.

| Metric | Result | Target | |
| --- | --- | --- | --- |
| Tax: predicted within ±10% of the real 2025 bill | 50% of 10 parcels | most parcels | miss |
| Critic: planted errors caught | 5 of 5 | 5 of 5 | pass |
| Trust: numbers whose source links work | 6 of 116 | 100% | miss |
| Speed: median / slowest run | 26 s / 43 s | under 2 minutes | pass |
| Cost per memo | about $0.25 | logged | pass |
| Rent range holds the real rent | not measured yet | about 80% | not measured |
| Investor review | not measured yet | none in spec | not measured |

Only 10 of the planned 30 tax parcels have been collected, so treat the tax numbers as a first look. What to fix next is in the report and in [docs/LIMITATIONS-AND-NEXT-STEPS.md](docs/LIMITATIONS-AND-NEXT-STEPS.md).

## Try it on your computer

You need a current Node.js (the project runs on Node 26) and Git.

### Demo mode: no API keys, no cost

Demo mode replays three saved memos for real Fulton County homes (the saved memos are in `src/lib/demo/` and `samples/`). The first screen still asks the county's free public data service to find the parcel, so you need an internet connection but no account.

```bash
git clone https://github.com/sjooma/day-one-reality-check.git
cd day-one-reality-check
npm install
cp .env.example .env.local
```

Open `.env.local` and set `DEMO_MODE=1` (leave the keys blank), then:

```bash
npm run dev
```

Open http://localhost:3000. The page lists the three deals to enter exactly (an address, an asking price and 3 bedrooms), for example `405 Cadeleigh Ct` at `535000`. Two of the three saved memos ended with the "review found a problem" warning, which is how the app behaves when the critic is not satisfied.

### Full mode: your own keys

Remove `DEMO_MODE` and fill in `.env.local`:

| Name | What it is | Where to get it |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | Writes and checks the memo (about $0.20 to $0.35 a memo) | Anthropic Console |
| `HUD_API_TOKEN` | HUD fair market rents | huduser.gov/hudapi/public/register (free) |
| `CENSUS_API_KEY` | Census median rent | api.census.gov/data/key_signup.html (free) |
| `MEMO_DAILY_CAP` | Memos allowed per day for the whole app (default 10, `0` pauses) | you choose |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Keeps the daily count reliably on Vercel (free Upstash Redis). Without them the count is kept in memory per server | upstash.com or the Vercel Marketplace |

Never commit `.env.local`; it is ignored by git.

### Checks and evals

```bash
npm run lint
npm run typecheck
npm test                 # unit tests, including all the financial math
npm run compare-bills    # tax backtest against real bills (free)
npm run eval:critic      # the 5 planted errors (calls the model, costs money)
npm run eval:report      # rebuilds evals/REPORT.md
```

## Product decisions

_To be written by the owner: why the math stays in code, why the maximum offer uses the conservative case, why the app shows ranges._

<!--
Prompts for this section:
- Why does every number come from code and public data, and never from the model?
- Why is the maximum offer based on the conservative case and not the base case?
- Why show a tax range and underwrite the high end instead of one number?
- Why a workflow with a critic loop instead of a free-roaming agent?
- What did the evals show that changed your mind?
-->

## Limitations

- **Fulton County, single-family rentals only.** No other counties, multifamily, flood risk or code violations.
- **Tax is a range built on an assumption** that the county reassesses toward your price. On 10 backtest parcels it leans high by about 25% and only half land within ±10%; some rates are still in doubt.
- **Rent is an area figure** (HUD and Census for the ZIP code), not the house or its lease, and has not yet been checked against real rents.
- **Insurance, vacancy, repairs and the targets are starting assumptions** the owner chose, labelled as such in every memo.
- **The writer can still fail review.** The memo is then shown with a warning. Source links are not all working yet (see the report).
- **It depends on outside services** (the county, HUD, Census, the model provider) and on prepaid credit.
- It never uses tenant, applicant or protected-class data and does not set rents.

The detailed list is in [evals/REPORT.md](evals/REPORT.md) and [docs/LIMITATIONS-AND-NEXT-STEPS.md](docs/LIMITATIONS-AND-NEXT-STEPS.md).

## Sample memos

Three memos for real addresses, as the app wrote them, are in [samples/](samples/) (no owner names).

## Disclaimer

This is an estimate built from public data and stated assumptions. It is not legal, tax or financial advice.

This product uses the HUD User Data API but is not endorsed or certified by HUD User.

## License

[MIT](LICENSE).
