# Rent worker

Returns a monthly rent range (low, mid, high) for a ZIP code and bedroom count, from two public sources. Uses no tenant data.

| Source | What it is | Notes |
| --- | --- | --- |
| HUD Small Area Fair Market Rent | A benchmark rent by ZIP and bedrooms (Atlanta-Sandy Springs-Roswell uses SAFMR) | Needs `HUD_API_TOKEN`. HUD has no column above 4 bedrooms. |
| Census ACS 5-year (2020-2024), table B25031 | Median gross rent by bedrooms for the ZIP Code Tabulation Area, with margin of error | Needs `CENSUS_API_KEY`. Gross rent includes utilities. |

ZIP: the one the user typed, otherwise looked up from the address with the free Census Geocoder (it returns the ZIP Code Tabulation Area the address falls in).

## Fixtures
- `hud-fmr-atlanta-trimmed.json`: a **real** HUD response, trimmed to 7 rows.
- `geocoder-167-peachtree.json`: a **real** Census Geocoder response, trimmed.
- `census-acs-30305-3br.json` and `census-acs-30318-3br.json`: **real** Census ACS 2020-2024 responses (3-bedroom median gross rent), saved by the project owner on 2026-12-14. ZIP 30305 is *top-coded*: Census returns 3501 with margin of error -333333333, meaning "$3,500 or more", so the code treats it as a floor.
- `census-acs-B25031-synthetic.json`: **synthetic**, made up only to test Census's special "no data" codes (-666666666, -222222222, -555555555). Not Census data.

To save another real response, run this on your own computer (put your real key in place of `YOUR_KEY`):

```
curl -s "https://api.census.gov/data/2024/acs/acs5?get=NAME,B25031_005E,B25031_005M&for=zip%20code%20tabulation%20area:30305&key=YOUR_KEY" > acs-30305-3br.json
```

Census special codes are explained at https://www.census.gov/data/developers/data-sets/acs-1year/notes-on-acs-estimate-and-annotation-values.html.
