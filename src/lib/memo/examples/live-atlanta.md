# Deal memo: 836 PONCE DE LEON TER NE

**Verdict:** Pass: the highest price that meets both targets, $120,000, is well below the $450,000 asking price.

## Key points
- The highest price at which the conservative case meets both targets is $120,000, and the limiting target is cash-on-cash.
- At the asking price of $450,000, the base case debt service coverage ratio is 0.36x against a target of 1.20x.
- At the asking price, the base case annual cash flow is -$19,471 and cash-on-cash is -18.81% against a target of 8%.
- Estimated property tax of $10,060 is a large share of operating costs of $17,527, leaving net operating income of $10,735 against yearly debt service of $30,206.

## Cases
- **Base:** At the asking price, net operating income is $10,735 against yearly debt service of $30,206, giving a debt service coverage ratio of 0.36x and annual cash flow of -$19,471.
- **Conservative:** With the interest rate at 8%, the debt service coverage ratio is 0.34x and cash-on-cash is -20.25%. This case supports an offer up to $120,000.
- **Downside:** This case lowers the monthly rent to $2,304, which is the low rent estimate reduced by a tenth, and uses an interest rate of 8.5% with higher vacancy and insurance assumptions. Net operating income is $6,372, the debt service coverage ratio is 0.19x and annual cash flow is -$26,845.

## Flags
- The rent range is a single figure ($2,560) because only HUD's fair market rent was available, so there is no real range; it is an area estimate, not this property's lease.
- The lower tax estimate ($7,364) and the higher estimate ($10,060) differ widely; the cases use the higher figure.
- The tax caveats say the county could value the home above the price paid, and that the tax could fall to the lower figure but the county is not required to cut the value. The higher figure is not presented as a ceiling.
- The tax rates are for the tax year given in the JSON caveats, and later years' rates may differ.
- The tax estimate includes a parks levy that the state report omits, and whether the address is in Atlanta Public Schools or Fulton County Schools has not yet been checked.
- The year's tax bill goes to whoever owned the home on January first; the estimate is for the first full year after the county records the sale.
- Insurance of $1,532 is an estimate, not a quote.
- The ZIP code was looked up from the address with the Census Geocoder, and Census rent was skipped because no API key is set.
- Several defaults are proposed starting guesses awaiting owner decision, not facts.

## Assumptions
- Loan: down payment of 20%, interest rate of 7.5%, term of 30 years; these are owner-approved.
- Vacancy of 8% is a share of gross rent; it is a rounded builder value awaiting owner decision.
- Repairs of 8%, capital expenses of 5% and management of 8% are shares of collected rent (gross rent minus vacancy); all are proposed and awaiting owner decision.
- Closing costs of 3% are a share of the price; this is proposed and awaiting owner decision.
- Insurance of $1,532 is an estimate.
- Targets are a debt service coverage ratio of 1.20x and cash-on-cash of 8%; both are proposed and awaiting owner decision.
- No homestead exemption is assumed.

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
Passed review: true. Attempts: 3.
write #1: 27560 in, 1495 out, $0.0701, 9464 ms
write #2: 29315 in, 1542 out, $0.0741, 8884 ms
review #2: 27952 in, 1250 out, $0.0684, 8550 ms
write #3: 29340 in, 1560 out, $0.0743, 8197 ms
review #3: 27969 in, 1239 out, $0.0683, 7467 ms

memo: 5 model calls, 142136 input tokens, 7086 output tokens, $0.3551, 42.6 s
