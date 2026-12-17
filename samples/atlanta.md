# Deal memo: 836 PONCE DE LEON TER NE

> **Warning: this memo did not pass review.** Read it with care. What failed:
> - flags[2]: Mentions "tenant". Tenant, applicant and protected-class content is not allowed.

**Verdict:** Pass: the highest price that meets both targets, $99,000, is well below the $450,000 asking price.

## Key points
- The maximum offer of $99,000 is based on the conservative case and is limited by the cash-on-cash target.
- At the asking price, the base case has a debt service coverage ratio of 0.43x against a target of 1.20x.
- The base case annual cash flow is -$17,230, a cash-on-cash return of -16.65% against a target of 8%.
- Estimated property tax of $10,060 is a large cost against collected rent of $31,100 in the base case.
- Cash invested at the asking price is $103,500, made up of the down payment and closing costs.

## Cases
- **Base:** At mid rent of $2,817 a month, net operating income is $12,976 against yearly debt service of $30,206, so the debt service coverage ratio is 0.43x.
- **Conservative:** With low rent of $2,339 a month and a rate of 8%, the debt service coverage ratio is 0.28x and cash-on-cash is -22.12%. This case supports an offer up to $99,000.
- **Downside:** With rent of $2,105 a month, a rate of 8.5%, higher vacancy and higher insurance, the debt service coverage ratio is 0.14x and annual cash flow is -$28,429.

## Flags
- Property tax has a lower estimate of $7,364 and a higher estimate of $10,060; the cases use the higher figure. The higher figure is not a ceiling, because the county could value the home above the price paid, so actual tax could be higher still.
- The county is not required to cut its value to the price paid, so tax could stay at the higher estimate rather than fall to the lower one.
- Rent comes from area statistics (HUD and Census), not from this property's actual lease, and Census gross rent includes utilities, so it runs higher than rent with tenant-paid utilities.
- The ZIP code was looked up from the address with the Census Geocoder, not typed by the user.
- Insurance of $1,532 is an estimate, not a quote.
- The tax rates are for the tax year shown in the sources list, and later years' rates may differ.
- The tax figure includes a parks levy that the state report omits. Some Atlanta addresses may be in Fulton County Schools instead of Atlanta Public Schools; this has not yet been checked.
- The year's tax bill goes to whoever owned the home on January first, and the sale contract decides any split. The estimate is for the first full year after the county records the sale.
- No homestead exemption is assumed, because a rental does not qualify.

## Assumptions
- Loan: 20% down, a rate of 7.5% and a term of 30 years, all chosen by the owner.
- Vacancy of 8% is a share of gross rent; it is a rounded value approved by the owner.
- Repairs of 8%, capital expenses of 5% and management of 8% are shares of collected rent (gross rent minus vacancy); they are owner-approved starting assumptions, not measured facts.
- Closing costs of 3% are a share of the price and are an owner-approved starting assumption.
- Insurance of $1,532 a year is an estimate approved by the owner as a default, to be replaced with a quote.
- Targets are a debt service coverage ratio of 1.20x and cash-on-cash of 8%; both are owner-approved starting assumptions.

## Sources
- Calculated by Day-One Reality Check: no web page (calculation), retrieved 2026-12-16T12:59:22.920Z
- Entered by the user: no web page (user input), retrieved 2026-12-16T12:59:22.920Z
- Fulton County Tax Parcels: https://gismaps.fultoncountyga.gov/arcgispub/rest/services/OpenData/Tax_Parcels/MapServer/0/query?outFields=*&returnGeometry=false&resultRecordCount=25&orderByFields=Address&f=json&where=ParcelID+LIKE+%2714%25001700030389%27, retrieved 2026-12-16T12:59:20.624Z
- Fulton County value history: https://gismaps.fultoncountyga.gov/arcgispub2/rest/services/PropertyMapViewer/GlobalSearch/MapServer/2/query?where=ParcelID+IN+%28%2714+001700030389%27%29+AND+TaxYear+%3E%3D+2024&outFields=ParcelID%2CTaxYear%2CApprValue%2CAssessed&returnGeometry=false&orderByFields=ParcelID%2CTaxYear&resultRecordCount=2000&f=json, retrieved 2026-12-16T12:59:20.624Z
- Fulton County rate 2025: Fulton County: 2025 general fund rate held at 8.87 mills: https://www.fultoncountyga.gov/News/2025/08/06/Fulton-Holds-Millage-Rate-at-8-87-mills-for-2025, retrieved 2026-12-11
- Atlanta Public Schools rate 2025: Fulton County Board of Commissioners: 2025 school rate resolution (17.080): https://fulton.legistar.com/LegislationDetail.aspx?GUID=BB1C2D74-6928-4E81-A352-73B68FA69223&ID=7515805&Options=&Search=, retrieved 2026-12-11
- City of Atlanta rate 2025: Fulton County Tax Commissioner: millage rates through 2025: https://www.fultoncountytaxes.org/media/Millage_Rates_Through_2025.pdf, retrieved 2026-12-11
- GA-ASSESS-40: O.C.G.A. § 48-5-7(a): https://dor.georgia.gov/property-tax-valuation, retrieved 2026-12-12
- GA-FMV-DEFINITION: O.C.G.A. § 48-5-2(3) (2025 text): https://law.justia.com/codes/georgia/title-48/chapter-5/article-1/section-48-5-2/, retrieved 2026-12-12
- GA-HOMESTEAD: O.C.G.A. § 48-5-40(3), (3)(K); O.C.G.A. § 48-5-44.2(a)(4), (b)(1) (HB 581, 2024): https://law.justia.com/codes/georgia/title-48/chapter-5/article-2/part-1/section-48-5-40/, retrieved 2026-12-12
- GA-JAN1: O.C.G.A. §§ 48-5-9 and 48-5-10: https://law.justia.com/codes/georgia/2022/title-48/chapter-5/article-1/section-48-5-9/, retrieved 2026-12-12
- Day-One Reality Check tax worker: no web page (calculation), retrieved 2026-12-16T12:59:22.920Z
- Census ACS median gross rent (table B25031) (ACS 5-year 2020-2024): https://api.census.gov/data/2024/acs/acs5?get=NAME,B25031_005E,B25031_005M&for=zip%20code%20tabulation%20area:30306, retrieved 2026-12-16T12:59:21.145Z
- HUD Small Area Fair Market Rent (FY2027): https://www.huduser.gov/portal/datasets/fmr/smallarea/index.html, retrieved 2026-12-16T12:59:21.145Z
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
