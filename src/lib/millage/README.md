# Millage table (Fulton County, tax year 2025)

Rate = county + school system + city (+ special district). The city comes from the first two digits of the
parcel's `TaxDist` code (`05W` -> `05` -> Atlanta). Data and sources are in `data.ts`; `lookupMillage()` returns
the total with every component sourced, and returns `null` for an unknown code instead of guessing.

## How it was checked
- Nine jurisdictions are tested against the all-in totals in the Tax Commissioner's published 2025 rate sheet.
  (The PDF loses its column headers when text is extracted, so each total was matched to its city by arithmetic.)
- Seven cities (Alpharetta, College Park, East Point, Fairburn, Hapeville, Roswell, Milton) come from the
  state report only. The state's PDF extracts poorly, so those rates are from three published transcriptions of it that agree.

## Open items (do these before trusting a memo)
1. **Fairburn is disputed.** State report 2025 shows 8.100 with the bond rate blank; earlier years total 9.560. We use 9.560.
2. **Atlanta parks levy.** The state report lists Atlanta at 10.370; the Tax Commissioner's total implies 11.370. We use the Tax Commissioner's.
3. **Atlanta addresses in Fulton County Schools.** We assume all Atlanta is Atlanta Public Schools (20.5). Not yet checked.
4. **Sub-districts** (a suffix like `W` in `05W`): tax allocation districts add no millage, but business-improvement and Beltline levies are not
   included, and whether they apply to a single-family home is unverified. The result carries a caveat.
5. **Year.** These are 2025 rates. Fulton Schools may rise by 1.000 and Roswell has proposed a large increase for 2026.
   The backtest against real 2025 bills (Day 5) is the real test of this table.

## Added with the tax worker
- The county bill includes city tax only for some cities (rule `FULTON-BILL-SCOPE`). For the others, the Tax Commissioner's bill omits the city levy, so it cannot be used to check that city's rate. The tax worker adds a caveat for those cities and reports the county-bill-only figures (`countyBillHigh`, `countyBillLow`) separately from the all-in total.
- The 40% assessment ratio now lives in `src/lib/tax/rules/georgia.ts` (rule `GA-ASSESS-40`), not in this folder.
