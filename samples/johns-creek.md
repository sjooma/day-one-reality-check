# Deal memo: 405 CADELEIGH CT

**Verdict:** Pass: the highest price that meets both targets, $158,000, is well below the $535,000 asking price.

## Key points
- The base case at the asking price of $535,000 produces a DSCR of 0.40x against a target of 1.20x, and a cash-on-cash return of -17.39% against a target of 8%.
- Base-case annual cash flow is -$21,402, because yearly debt service of $35,912 exceeds NOI of $14,510.
- The maximum offer is based on the conservative case and is limited by the cash-on-cash target.
- Estimated property tax of $6,390 a year is used in every case, together with insurance of $1,532 in the base case.
- Rent is an area estimate, with a mid figure of $2,572 a month.

## Cases
- **Base:** At $2,572 a month in rent and a rate of 7.5%, NOI is $14,510, DSCR is 0.40x and cash-on-cash is -17.39%.
- **Conservative:** With rent of $2,449 a month and a rate of 8%, DSCR is 0.36x and annual cash flow is -$24,249. The conservative case supports an offer up to $158,000.
- **Downside:** With rent of $2,204 a month, a rate of 8.5%, higher vacancy and higher insurance, DSCR falls to 0.23x and annual cash flow is -$30,245.

## Flags
- The lower tax estimate is $5,713 and the higher estimate is $6,390; the cases use the higher figure. It is not a ceiling, because the county could value the home above the price paid.
- Insurance is an estimate, not a quote.
- Rent comes from area statistics (HUD and Census), not from this property's actual lease. Census gross rent includes utilities, so it runs higher than rent where utilities are paid separately.
- The ZIP code was looked up from the address with the Census Geocoder, not typed by the user.
- The tax rates are for the tax year shown in the sources list, and later years' rates may differ.
- No homestead exemption is assumed, because a rental does not qualify.
- The year's tax bill goes to whoever owned the home on January first, usually the seller, and the sale contract decides any split. The tax estimate is for the first full year after the county records the sale.
- Repairs, capex, management, closing costs and the two targets are owner-approved starting assumptions, not measured facts.

## Assumptions
- Loan: down payment of 20% of the price, an interest rate of 7.5% and a term of 30 years, all chosen by the owner.
- Vacancy is 8% of gross rent, a rounded value approved by the owner.
- Repairs are 8%, capex is 5% and management is 8%, each of collected rent (gross rent minus vacancy), and all owner-approved.
- Closing costs are 3% of the price, owner-approved.
- Insurance is $1,532 a year, an estimate approved by the owner as the default and to be replaced with a quote.
- Targets are a DSCR of 1.20x and cash-on-cash of 8%, both owner-approved.

## Sources
- Calculated by Day-One Reality Check: no web page (calculation), retrieved 2026-12-16T12:59:50.444Z
- Entered by the user: no web page (user input), retrieved 2026-12-16T12:59:50.444Z
- Fulton County Tax Parcels: https://gismaps.fultoncountyga.gov/arcgispub/rest/services/OpenData/Tax_Parcels/MapServer/0/query?outFields=*&returnGeometry=false&resultRecordCount=25&orderByFields=Address&f=json&where=ParcelID+LIKE+%2711%25077003171647%27, retrieved 2026-12-16T12:59:48.746Z
- Fulton County value history: https://gismaps.fultoncountyga.gov/arcgispub2/rest/services/PropertyMapViewer/GlobalSearch/MapServer/2/query?where=ParcelID+IN+%28%2711+077003171647%27%29+AND+TaxYear+%3E%3D+2024&outFields=ParcelID%2CTaxYear%2CApprValue%2CAssessed&returnGeometry=false&orderByFields=ParcelID%2CTaxYear&resultRecordCount=2000&f=json, retrieved 2026-12-16T12:59:48.746Z
- Fulton County rate 2025: Fulton County: 2025 general fund rate held at 8.87 mills: https://www.fultoncountyga.gov/News/2025/08/06/Fulton-Holds-Millage-Rate-at-8-87-mills-for-2025, retrieved 2026-12-11
- Fulton County Schools rate 2025: Fulton County Board of Commissioners: 2025 school rate resolution (17.080): https://fulton.legistar.com/LegislationDetail.aspx?GUID=BB1C2D74-6928-4E81-A352-73B68FA69223&ID=7515805&Options=&Search=, retrieved 2026-12-11
- City of Johns Creek rate 2025: Georgia Dept. of Revenue: 2025 County Ad Valorem Tax Digest Millage Rates: https://dor.georgia.gov/document/document/2025-georgia-county-ad-valorem-tax-digest-millage-ratespdf/download, retrieved 2026-12-11
- GA-ASSESS-40: O.C.G.A. § 48-5-7(a): https://dor.georgia.gov/property-tax-valuation, retrieved 2026-12-12
- GA-FMV-DEFINITION: O.C.G.A. § 48-5-2(3) (2025 text): https://law.justia.com/codes/georgia/title-48/chapter-5/article-1/section-48-5-2/, retrieved 2026-12-12
- GA-HOMESTEAD: O.C.G.A. § 48-5-40(3), (3)(K); O.C.G.A. § 48-5-44.2(a)(4), (b)(1) (HB 581, 2024): https://law.justia.com/codes/georgia/title-48/chapter-5/article-2/part-1/section-48-5-40/, retrieved 2026-12-12
- GA-JAN1: O.C.G.A. §§ 48-5-9 and 48-5-10: https://law.justia.com/codes/georgia/2022/title-48/chapter-5/article-1/section-48-5-9/, retrieved 2026-12-12
- Day-One Reality Check tax worker: no web page (calculation), retrieved 2026-12-16T12:59:50.444Z
- Census ACS median gross rent (table B25031) (ACS 5-year 2020-2024): https://api.census.gov/data/2024/acs/acs5?get=NAME,B25031_005E,B25031_005M&for=zip%20code%20tabulation%20area:30005, retrieved 2026-12-16T12:59:49.234Z
- HUD Small Area Fair Market Rent (FY2027): https://www.huduser.gov/portal/datasets/fmr/smallarea/index.html, retrieved 2026-12-16T12:59:49.234Z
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
