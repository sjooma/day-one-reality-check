# Tax bill comparison (Day 2 outside check, Day 5 backtest)

Tests the two things the product claims: that the millage table is right, and that "40% of the sale price × the rate" predicts the real bill.

## How to run it
1. Copy `bills.template.csv` to `bills.csv` (the template has the columns and instructions).
2. For each parcel that sold in 2024, find its **2025 tax bill** on the Fulton County Tax Commissioner's "Search for a Tax Bill" page
   (linked from fultoncountyga.gov, Tax Commissioner, Property Taxes). Add one row: the parcel ID (as the app shows it, e.g. `14 007700060649`),
   the sale price, the sale date, the total 2025 bill, and whether the bill shows any exemption.
   **Add up only the tax lines** (county, schools, city, bonds). Leave out fees, such as the City of Atlanta's solid waste charge that appears on its bill.
3. Run:
   ```bash
   npm run compare-bills
   ```
4. Read `evals/bill-comparison/report.md`. Commit it only when it uses real bills.

## Choosing parcels
- Use single-family homes that sold in 2024 in a normal arm's-length sale (skip $0 or token amounts, foreclosures and family transfers) (so the 2025 bill is the first full bill under the new owner).
- Use parcels in cities whose own tax is **on the Fulton County bill**: Atlanta, Sandy Springs, Johns Creek, Mountain Park, Chattahoochee Hills, South Fulton, and (from tax year 2025) Union City and Palmetto. See rule `FULTON-BILL-SCOPE` in `src/lib/tax/rules/georgia.ts`.
- Prefer Atlanta, Sandy Springs and Johns Creek: most of the 20 parcels should come from those three.
- Parcels in other cities (East Point, Roswell, Alpharetta, Milton, College Park, Fairburn, Hapeville) get their city tax on a separate city bill. The comparison now uses county + school millage only for those rows and labels them "county + school only", so they still count but say less about the city rate. This also means the county bill cannot confirm the disputed Fairburn rate.
- In the `actual_2025_tax` column, add up the 2025 **tax** lines only. Leave out fees, such as the City of Atlanta solid waste charge.
- Spread the Atlanta parcels around the city. The Atlanta-schools doubt in `src/lib/millage/README.md` is the biggest open question.
- If a bill shows a homestead exemption, mark `yes`. Those rows are listed but not scored, because the product predicts a rental with no exemption.

## How to read the report
- **Method A** is what the product does. **Method B** uses the county's own 2025 assessed value, so it tests the rates alone.
- B good, A bad: rates are fine, the county just hadn't reassessed to the sale price yet. Show a range.
- B bad: look at the rates (Fairburn, Atlanta schools, special districts) for the rows with the largest error.
- Plan target: most rows within ±10%. With fewer than 10 scored rows the report says it is a first look only.
