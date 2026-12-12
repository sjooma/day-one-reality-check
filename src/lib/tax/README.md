# Tax worker and Georgia rules

`rules/georgia.ts` is the list of legal and county rules the estimate relies on. Each has a plain-English statement, a citation,
a source URL and a retrieved-on date, and a status (`verified`, `repealed`, `unverified`). `worker.ts` turns a parcel, a price and
a tax rate into a `TaxEstimate` (high, low, the seller's tax, the rule ids used, and caveats). All of it is plain TypeScript; no model output.

## Rule check log (2026-12-12)
Each source page was opened and read before being cited.

| Rule | Result |
| --- | --- |
| GA-ASSESS-40 | Confirmed by the DOR page and the text of 48-5-7(a). |
| GA-SALE-CAP | **Repealed.** The 2022 text has it; the 2024 and 2025 editions of 48-5-2(3) do not. Deleted effective 1/1/2025 by HB 581. Kept as a repealed rule; the worker does not apply it. |
| GA-JAN1 | Confirmed, but 48-5-9 alone does not mention January 1. The date comes from 48-5-10, the DOR page and the Fulton Tax Commissioner. |
| GA-HOMESTEAD | Confirmed by 48-5-40(3) and (3)(K), and 48-5-44.2 (HB 581). |
| GA-HB581-NO-TRANSFER | Added. 48-5-44.2(b)(2): the exemption does not pass to a subsequent owner. |
| GA-FMV-DEFINITION | Added. 48-5-2(3) definition of fair market value (2025 text). |
| FULTON-BILL-SCOPE | **List corrected.** Sources show six cities on the county bill, plus Union City and Palmetto from tax year 2025, not five. |

## Adding or changing a rule
Open the source, confirm it says what the statement says, then edit `georgia.ts`. If you cannot confirm it, set `status: "unverified"`
and explain in `verificationNote`. `georgia.test.ts` fails if a rule has no source URL.
