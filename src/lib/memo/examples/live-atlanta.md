# Deal memo: 836 PONCE DE LEON TER NE

> **Warning: this memo did not pass review.** Read it with care. What failed:
> - flags[5]: "The tax rates used are for the most recent tax year in the source data, and rates for later years may differ." — JSON says rates are for tax year 2025, not that it is the most recent year in the source data; unsupported claim.

**Verdict:** Pass: the highest price that meets both targets, $120,000, is well below the $450,000 asking price.

## Key points
- At $450,000, the base case debt service coverage ratio is 0.36x against a target of 1.20x, and cash-on-cash is -18.81% against a target of 8%.
- Base case net operating income is $10,735, while yearly debt service is $30,206, leaving annual cash flow of -$19,471.
- Estimated property tax of $10,060 is the largest operating cost line in the base case.
- The maximum price comes from the conservative case and is limited by the cash-on-cash target.
- Rent is an area estimate of $2,560 a month, not a figure from this property's lease.

## Cases
- **Base:** With the loan assumptions at an interest rate of 7.5%, the base case shows net operating income of $10,735 and a debt service coverage ratio of 0.36x. Annual cash flow is -$19,471, or -18.81% on $103,500 invested.
- **Conservative:** The conservative case raises the interest rate to 8%, with rent unchanged. The debt service coverage ratio is 0.34x and cash-on-cash is -20.25%, and this case supports an offer up to $120,000.
- **Downside:** The downside case uses rent of $2,304 a month, a rate of 8.5%, and higher vacancy and insurance. Net operating income is $6,372 against yearly debt service of $33,217, for annual cash flow of -$26,845.

## Flags
- The rent range is a single figure: only HUD fair market rent was available, so low, mid and high rent are all $2,560.
- Estimated property tax ranges from $7,364 to $10,060; the lower figure depends on the county reducing its value, which is not required. The cases use the higher figure.
- Insurance of $1,532 is an estimate, not a quote.
- The ZIP code was looked up from the address by the Census Geocoder, and Census rent data was skipped because no API key is set.
- The tax estimate includes a parks levy that the state report omits, and the school district assignment (Atlanta Public Schools or Fulton County Schools) has not been checked.
- The tax rates used are for the most recent tax year in the source data, and rates for later years may differ.
- Georgia no longer caps a home's value at its last sale price, so the county could value the home above the price paid, and the high tax figure is not a firm upper limit.
- Several defaults are marked as proposed and awaiting owner decision.

## Assumptions
- Loan (owner-approved): down payment of 20% of price, interest rate of 7.5%, and a term of 30 years years.
- Vacancy of 8% is applied to gross rent; it is a rounded value awaiting owner decision.
- Repairs of 8%, capital expenses of 5% and management of 8% are applied to collected rent (gross rent minus vacancy); these are proposed rules of thumb awaiting owner decision.
- Closing costs of 3% are applied to the price and are proposed, awaiting owner decision.
- Insurance of $1,532 a year is an estimate.
- Targets are a debt service coverage ratio of 1.20x and cash-on-cash of 8%; both are proposed and awaiting owner decision.
- No homestead exemption is assumed.
- The three cases were specified by the owner.

## Sources
- Calculated by Day-One Reality Check: no web page (calculation), retrieved 2026-12-14T12:58:33.816Z
- Entered by the user: no web page (user input), retrieved 2026-12-14T12:58:33.816Z
- Fulton County Tax Parcels: https://gismaps.fultoncountyga.gov/arcgispub/rest/services/OpenData/Tax_Parcels/MapServer/0/query?outFields=*&returnGeometry=false&resultRecordCount=25&orderByFields=Address&f=json&where=ParcelID+LIKE+%2714%25001700030389%27, retrieved 2026-12-14T12:58:31.560Z
- Fulton County value history: https://gismaps.fultoncountyga.gov/arcgispub2/rest/services/PropertyMapViewer/GlobalSearch/MapServer/2/query?where=ParcelID+IN+%28%2714+001700030389%27%29+AND+TaxYear+%3E%3D+2024&outFields=ParcelID%2CTaxYear%2CApprValue%2CAssessed&returnGeometry=false&orderByFields=ParcelID%2CTaxYear&resultRecordCount=2000&f=json, retrieved 2026-12-14T12:58:31.560Z
- Fulton County rate 2025: Fulton County: 2025 general fund rate held at 8.87 mills: https://www.fultoncountyga.gov/News/2025/08/06/Fulton-Holds-Millage-Rate-at-8-87-mills-for-2025, retrieved 2026-12-11
- Atlanta Public Schools rate 2025: Fulton County Board of Commissioners: 2025 school rate resolution (17.080): https://fulton.legistar.com/LegislationDetail.aspx?GUID=BB1C2D74-6928-4E81-A352-73B68FA69223&ID=7515805&Options=&Search=, retrieved 2026-12-11
- City of Atlanta rate 2025: Fulton County Tax Commissioner: millage rates through 2025: https://www.fultoncountytaxes.org/media/Millage_Rates_Through_2025.pdf, retrieved 2026-12-11
- GA-ASSESS-40: O.C.G.A. § 48-5-7(a): https://dor.georgia.gov/property-tax-valuation, retrieved 2026-12-12
- GA-FMV-DEFINITION: O.C.G.A. § 48-5-2(3) (2025 text): https://law.justia.com/codes/georgia/title-48/chapter-5/article-1/section-48-5-2/, retrieved 2026-12-12
- GA-HOMESTEAD: O.C.G.A. § 48-5-40(3), (3)(K); O.C.G.A. § 48-5-44.2(a)(4), (b)(1) (HB 581, 2024): https://law.justia.com/codes/georgia/title-48/chapter-5/article-2/part-1/section-48-5-40/, retrieved 2026-12-12
- GA-JAN1: O.C.G.A. §§ 48-5-9 and 48-5-10: https://law.justia.com/codes/georgia/2022/title-48/chapter-5/article-1/section-48-5-9/, retrieved 2026-12-12
- Day-One Reality Check tax worker: no web page (calculation), retrieved 2026-12-14T12:58:33.816Z
- HUD Small Area Fair Market Rent (FY2027): https://www.huduser.gov/hudapi/public/fmr/data/METRO12060M12060, retrieved 2026-12-14T12:58:32.072Z
- Down payment default: no web page (default), retrieved 2026-12-14
- Interest rate default: no web page (default), retrieved 2026-12-14
- Loan term default: no web page (default), retrieved 2026-12-14
- Vacancy default: https://www.census.gov/housing/hvs/files/annual25/rvr_state_25.csv, retrieved 2026-12-14
- Repairs default: no web page (default), retrieved 2026-12-14
- Capex default: no web page (default), retrieved 2026-12-14
- Management default: no web page (default), retrieved 2026-12-14
- Closing cost default: no web page (default), retrieved 2026-12-14
- Insurance estimate: https://www.steadily.com/states/georgia, retrieved 2026-12-14
- Case definitions: no web page (default), retrieved 2026-12-14
- DSCR target: no web page (default), retrieved 2026-12-14
- Cash-on-cash target: no web page (default), retrieved 2026-12-14

This memo is not legal, tax or financial advice.

---
Passed review: false. Attempts: 3.
write #1: 27202 in, 1512 out, $0.0695, 11363 ms
write #2: 28976 in, 1544 out, $0.0734, 8560 ms
write #3: 28934 in, 1543 out, $0.0733, 8108 ms
review #3: 27975 in, 1289 out, $0.0688, 8133 ms

memo: 4 model calls, 113087 input tokens, 5888 output tokens, $0.2851, 36.2 s
