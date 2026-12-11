# Tax bill comparison (Day 2 outside check, Day 5 backtest)

Tests the two things the product claims: that the millage table is right, and that "40% of the sale price × the rate" predicts the real bill.

## How to run it
1. Copy `bills.template.csv` to `bills.csv` (the template has the columns and instructions).
2. For each parcel that sold in 2024, find its **2025 tax bill** on the Fulton County Tax Commissioner's "Search for a Tax Bill" page
   (linked from fultoncountyga.gov, Tax Commissioner, Property Taxes). Add one row: the parcel ID (as the app shows it, e.g. `14 007700060649`),
   the sale price, the sale date, the total 2025 bill, and whether the bill shows any exemption.
3. Run:
   ```bash
   npm run compare-bills
   ```
4. Read `evals/bill-comparison/report.md`. Commit it only when it uses real bills.

## Choosing parcels
- Use single-family homes that sold in 2024 (so the 2025 bill is the first full bill under the new owner).
- Spread them across cities: Atlanta (several), Sandy Springs, East Point, Roswell, and one in Fairburn if you can. Fairburn and Atlanta-schools are the known doubts in `src/lib/millage/README.md`.
- If a bill shows a homestead exemption, mark `yes`. Those rows are listed but not scored, because the product predicts a rental with no exemption.

## How to read the report
- **Method A** is what the product does. **Method B** uses the county's own 2025 assessed value, so it tests the rates alone.
- B good, A bad: rates are fine, the county just hadn't reassessed to the sale price yet. Show a range.
- B bad: look at the rates (Fairburn, Atlanta schools, special districts) for the rows with the largest error.
- Plan target: most rows within ±10%. With fewer than 10 scored rows the report says it is a first look only.
