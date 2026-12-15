# Deal memo: 405 CADELEIGH CT

> **Warning: this memo did not pass review.** Read it with care. What failed:
> - flags[1]: "Property tax estimates range from $5,713 to $6,390; the model uses the higher of the two, and the county's actual valuation could differ from either estimate." — The low and high are not independent estimates: the low is the seller's current-value tax and the high is the larger of that and the tax at the price, and the 'actual valuation could differ' framing is acceptable but the 'two estimates' framing is slightly off. It is also unclear that the high figure is a ceiling.

**Verdict:** Pass: the highest price that meets both targets, $169,000, is well below the $535,000 asking price.

## Key points
- At the $535,000 asking price, the base case shows debt service of $35,912 a year against net operating income of $14,405.
- The base case debt service coverage ratio is 0.40x, compared with the 1.20x target.
- The base case annual cash flow is -$21,507, a cash-on-cash return of -17.48% against the 8% target.
- The maximum price is based on the conservative case and is limited by the cash-on-cash target.

## Cases
- **Base:** At the asking price, net operating income is $14,405, the debt service coverage ratio is 0.40x and annual cash flow is -$21,507.
- **Conservative:** With the interest rate raised, the debt service coverage ratio is 0.38x and cash-on-cash is -18.92%. This case supports an offer up to $169,000.
- **Downside:** This case uses a monthly rent figure of $2,304, doubled vacancy, a higher interest rate and higher insurance. Net operating income is $10,042 against debt service of $39,491, the debt service coverage ratio is 0.25x and annual cash flow is -$29,449.

## Flags
- The rent range is a single figure ($2,560), from HUD fair market rent only, so there is no real range. It is an area estimate, not this property's lease.
- Property tax estimates range from $5,713 to $6,390; the model uses the higher of the two, and the county's actual valuation could differ from either estimate.
- Insurance of $1,532 is an estimate, not a quote.
- The ZIP code was looked up from the address with the Census Geocoder, and Census rent data was skipped because no API key was set.
- Tax rates are for the tax year stated in the source notes, and rates for later years may differ. No homestead exemption is assumed.
- The year's tax bill goes to the owner on the January assessment date, and the sale contract decides any split.

## Assumptions
- Loan: 20% down, 7.5% interest rate and a 30 years-year term, all owner-approved defaults.
- Vacancy of 8% is a share of gross rent and is owner-approved, rounded from Census survey data.
- Repairs of 8%, capex of 5% and management of 8% are shares of collected rent (gross rent minus vacancy); they are owner-approved rules of thumb, not measured facts.
- Closing costs of 3% are a share of the price and are an owner-approved rule of thumb.
- Insurance of $1,532 is an estimate based on insurer-reported Georgia figures.
- Targets are a debt service coverage ratio of 1.20x and cash-on-cash of 8%, both owner-approved starting assumptions.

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
Passed review: false. Attempts: 3.
write #1: 27135 in, 1249 out, $0.0668, 8120 ms
write #2: 28667 in, 1297 out, $0.0703, 7965 ms
write #3: 28604 in, 1291 out, $0.0701, 7882 ms
review #3: 27658 in, 1242 out, $0.0677, 7576 ms

memo: 4 model calls, 112064 input tokens, 5079 output tokens, $0.2749, 31.6 s
