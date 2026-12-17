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
| Trust: numbers whose source links work | 112 of 112 (100%; 36 of 112 without pages I confirmed by hand) | 100% | pass, with the hand-checked caveat |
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

**I kept every number out of the model's hands.** All the financial math (tax, loan payment, net operating income, DSCR, cash-on-cash, the three cases, the maximum offer) is plain TypeScript with unit tests, and the memo writer refers to each number by name, like `{{maxOffer.price}}`, while code fills in the value. If a language model never types a number, it can't invent one, so the critic only has to guard the words. This is also why every number carries a source and a retrieval date: a figure an investor can't trace is a figure they shouldn't trust.

**The maximum offer uses the conservative case, on purpose.** I wanted a deliberately cautious number to start from, one I could loosen later with evidence, rather than a hopeful number I would have to walk back. The conservative case (the low end of the rent range and an interest rate half a point higher) has to meet both the DSCR and the cash-on-cash target, so the answer errs toward not overpaying. An idea for later, not built yet: offer guidance that opens at 90% to 95% of the maximum, to leave room to negotiate. I have not changed any default to make a result look better.

**It shows a tax range and tells you to underwrite the high end.** Georgia can reassess a home toward its sale price, and a rental gets no homestead exemption, so the seller's tax bill says little about yours, and the county may or may not catch up in year one. The errors are not symmetric: underestimating tax costs an investor real money, while overestimating only costs a deal. The backtest says the high figure leans high by about 25% on 10 parcels, with only half within ±10% of the real bill, and that is a result I publish rather than hide. It means the range is wider than I'd like and the rates still need work (see [evals/REPORT.md](evals/REPORT.md)).

**It is a workflow with a critic loop, not a free-roaming agent.** The steps are predictable (find the parcel, tax, rent, costs, write, check), so code runs them in order and the model does only what it's good at: writing and checking sentences. The critic runs cheap code checks first, then a model review of each sentence, with a hard cap of two retries so a picky critic and a stubborn writer can't loop and burn money. If a memo still fails, it is shown with a visible warning rather than hidden.

**"Every number has a source" needed a link check, not just a label.** I had assumed that attaching a source to each number was enough. When I first checked the links in three sample memos, only 6 of 116 numbers had a source link that worked: one HUD link pointed at an API that needs a key, and some figures (my own default assumptions) have no web page at all. Because of that gap, I chose to fix it (on 2026-12-17): the HUD link now points at HUD's public rent page, and I opened four Georgia law pages in my own browser to confirm they load, which the checker now records separately. I then linked each of my default assumptions to its written record in the repo and left the price a user types out of the count, since it can never have an outside page. That brought it to 112 of 112 (100%). Counting only pages that load on their own it is 36 of 112 (32.1%), and the report shows both. The honest weak spot is the four Justia law pages, which only a person has confirmed. 

**I started with Fulton County, single-family rentals and the small investor.** Georgia reassesses at fair market value every year and gives investors no homestead discount, so when an investor buys from an owner-occupant the seller's low tax bill disappears. That is a trap a small investor can easily walk into, and a tax range is the first thing they need. Fulton also publishes good public data (parcels, values and rates), so every number can be traced to a source. Other counties, multifamily and anything about tenants are out of scope on purpose.

**Defaults are starting assumptions, and the memo says who set them.** Down payment, rate, vacancy, repairs, capex, management, closing costs and the two targets are my approved starting values, shown in every memo next to the word "owner" so they are never mistaken for measured facts. The only thing a user can replace is insurance, with a real quote.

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
