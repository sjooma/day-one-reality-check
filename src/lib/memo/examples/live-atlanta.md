# Deal memo: 836 PONCE DE LEON TER NE

**Verdict:** Pass: the highest price that meets both targets, $120,000, is well below the $450,000 asking price.

## Key points
- The highest price at which the conservative case meets both targets is $120,000, and the cash-on-cash target is the limiting one.
- At the asking price of $450,000, the base case debt service coverage ratio is 0.36x against a target of 1.20x.
- The base case annual cash flow is -$19,471, a cash-on-cash return of -18.81% against a target of 8%.
- Estimated property tax of $10,060 a year is a large share of the $28,262 of collected rent in the base case.

## Cases
- **Base:** At the asking price with a rate of 7.5%, net operating income is $10,735 against yearly debt service of $30,206, giving a ratio of 0.36x.
- **Conservative:** With the rate raised to 8% and rent unchanged, the ratio is 0.34x and annual cash flow is -$20,964. This case supports an offer up to $120,000.
- **Downside:** With rent of $2,304 a month, a rate of 8.5%, higher vacancy and higher insurance, the ratio is 0.19x and annual cash flow is -$26,845.

## Flags
- The rent range is a single figure ($2,560 a month, from HUD's fair market rent only), so there is no real range, and it is an area estimate, not this property's lease.
- The ZIP code was looked up from the address with the Census Geocoder, not entered by the user, and Census rent was skipped because no API key is set.
- Property tax has a lower estimate of $7,364 and a higher estimate of $10,060; the cases use the higher figure. The higher figure is not a ceiling, because Georgia no longer caps a home's value at its last sale price, so the county could value the home above the price paid.
- The price is below the county's current value, so tax could fall to the lower estimate, but the county is not required to cut the value.
- The tax estimate includes a parks levy that the state report omits, and some Atlanta addresses may be in Fulton County Schools instead of Atlanta Public Schools; this has not been checked.
- The tax rates are for the tax year shown in the sources list, and later years' rates may differ.
- No homestead exemption is assumed, because a rental does not qualify.
- The year's tax bill goes to whoever owned the home on the first of January, usually the seller, and the sale contract decides any split; the estimate is for the first full year after the county records the sale.
- Insurance of $1,532 is an estimate, not a quote.

## Assumptions
- Loan: down payment of 20%, rate of 7.5%, term of 30 years; all chosen by the owner.
- Vacancy of 8% is a share of gross rent.
- Repairs of 8%, capital expenses of 5% and management of 8% are shares of collected rent (gross rent minus vacancy); they are owner-approved starting assumptions, not measured facts.
- Closing costs of 3% are a share of the price and are an owner-approved starting assumption.
- Insurance of $1,532 a year is an estimate approved by the owner as the default.
- Targets are a DSCR of 1.20x and cash-on-cash of 8%, both owner-approved starting assumptions.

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
Passed review: true. Attempts: 2.
write #1: 27681 in, 1442 out, $0.0698, 9971 ms
write #2: 29345 in, 1457 out, $0.0733, 7798 ms
review #2: 27914 in, 1282 out, $0.0686, 8603 ms

memo: 3 model calls, 84940 input tokens, 4181 output tokens, $0.2117, 26.4 s
