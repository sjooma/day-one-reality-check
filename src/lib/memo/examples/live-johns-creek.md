# Deal memo: 405 CADELEIGH CT

**Verdict:** Pass: the highest price that meets both targets, $169,000, is well below the $535,000 asking price.

## Key points
- The conservative case supports an offer up to $169,000, limited by the cash-on-cash target, against an asking price of $535,000.
- In the base case, the debt service coverage ratio is 0.40x against a target of 1.20x.
- In the base case, annual cash flow is -$21,507 and cash-on-cash is -17.48%, against a cash-on-cash target of 8%.
- Rent is an area estimate of $2,560 a month from a single source, not a lease figure.
- Estimated property tax of $6,390 a year is used in all three cases.

## Cases
- **Base:** At the asking price with a rate of 7.5%, the monthly payment is $2,993 and net operating income is $14,405, which gives a debt service coverage ratio of 0.40x.
- **Conservative:** With the rate raised to 8% and rent unchanged, the debt service coverage ratio is 0.38x and annual cash flow is -$23,281. This case supports an offer up to $169,000.
- **Downside:** With rent of $2,304 a month, a rate of 8.5%, higher vacancy and higher insurance of $1,915, the debt service coverage ratio is 0.25x and annual cash flow is -$29,449.

## Flags
- Rent is a single figure from one source (HUD fair market rent), so there is no real range; low, mid and high rent are all $2,560.
- Rent comes from area statistics, not from this property's actual lease.
- The ZIP code was looked up from the address with the Census Geocoder, not entered by the user.
- Census rent was skipped because no Census API key is set.
- The lower tax estimate is $5,713 and the higher estimate is $6,390; the cases use the higher figure. The higher figure is not a ceiling, because Georgia no longer caps a home's value at its last sale price, so the county could value the home above the purchase price.
- The tax rates are for the tax year shown in the sources list, and later years' rates may differ.
- No homestead exemption is assumed, because a rental does not qualify.
- The year's tax bill goes to whoever owned the home on the January date, usually the seller, and the sale contract decides any split. The estimate is for the first full year after the county records the sale.
- Insurance of $1,532 is an estimate, not a quote.

## Assumptions
- Loan: down payment of 20%, rate of 7.5% and a term of 30 years; these are owner-chosen defaults.
- Vacancy of 8% is a share of gross rent and is a rounded value approved by the owner.
- Repairs of 8%, capital expenses of 5% and management of 8% are shares of collected rent (gross rent minus vacancy); they are owner-approved starting assumptions, not measured facts.
- Closing costs of 3% are a share of the price and are an owner-approved starting assumption.
- Insurance of $1,532 a year is an estimate, approved by the owner as the default, and should be replaced with a quote.
- Targets are a debt service coverage ratio of 1.20x and cash-on-cash of 8%; both are owner-approved starting assumptions.

## Sources
- Calculated by Day-One Reality Check: no web page (calculation), retrieved 2026-12-15T21:09:28.281Z
- Entered by the user: no web page (user input), retrieved 2026-12-15T21:09:28.281Z
- Fulton County Tax Parcels: https://gismaps.fultoncountyga.gov/arcgispub/rest/services/OpenData/Tax_Parcels/MapServer/0/query?outFields=*&returnGeometry=false&resultRecordCount=25&orderByFields=Address&f=json&where=ParcelID+LIKE+%2711%25077003171647%27, retrieved 2026-12-15T21:09:26.563Z
- Fulton County value history: https://gismaps.fultoncountyga.gov/arcgispub2/rest/services/PropertyMapViewer/GlobalSearch/MapServer/2/query?where=ParcelID+IN+%28%2711+077003171647%27%29+AND+TaxYear+%3E%3D+2024&outFields=ParcelID%2CTaxYear%2CApprValue%2CAssessed&returnGeometry=false&orderByFields=ParcelID%2CTaxYear&resultRecordCount=2000&f=json, retrieved 2026-12-15T21:09:26.563Z
- Fulton County rate 2025: Fulton County: 2025 general fund rate held at 8.87 mills: https://www.fultoncountyga.gov/News/2025/08/06/Fulton-Holds-Millage-Rate-at-8-87-mills-for-2025, retrieved 2026-12-11
- Fulton County Schools rate 2025: Fulton County Board of Commissioners: 2025 school rate resolution (17.080): https://fulton.legistar.com/LegislationDetail.aspx?GUID=BB1C2D74-6928-4E81-A352-73B68FA69223&ID=7515805&Options=&Search=, retrieved 2026-12-11
- City of Johns Creek rate 2025: Georgia Dept. of Revenue: 2025 County Ad Valorem Tax Digest Millage Rates: https://dor.georgia.gov/document/document/2025-georgia-county-ad-valorem-tax-digest-millage-ratespdf/download, retrieved 2026-12-11
- GA-ASSESS-40: O.C.G.A. § 48-5-7(a): https://dor.georgia.gov/property-tax-valuation, retrieved 2026-12-12
- GA-FMV-DEFINITION: O.C.G.A. § 48-5-2(3) (2025 text): https://law.justia.com/codes/georgia/title-48/chapter-5/article-1/section-48-5-2/, retrieved 2026-12-12
- GA-HOMESTEAD: O.C.G.A. § 48-5-40(3), (3)(K); O.C.G.A. § 48-5-44.2(a)(4), (b)(1) (HB 581, 2024): https://law.justia.com/codes/georgia/title-48/chapter-5/article-2/part-1/section-48-5-40/, retrieved 2026-12-12
- GA-JAN1: O.C.G.A. §§ 48-5-9 and 48-5-10: https://law.justia.com/codes/georgia/2022/title-48/chapter-5/article-1/section-48-5-9/, retrieved 2026-12-12
- Day-One Reality Check tax worker: no web page (calculation), retrieved 2026-12-15T21:09:28.281Z
- HUD Small Area Fair Market Rent (FY2027): https://www.huduser.gov/hudapi/public/fmr/data/METRO12060M12060, retrieved 2026-12-15T21:09:26.917Z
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
write #1: 27591 in, 1455 out, $0.0697, 8391 ms
write #2: 29271 in, 1450 out, $0.0730, 7131 ms
review #2: 27840 in, 1222 out, $0.0679, 8034 ms

memo: 3 model calls, 84702 input tokens, 4127 output tokens, $0.2107, 23.6 s
