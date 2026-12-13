/**
 * Georgia / Fulton County property tax rules the tax worker relies on.
 *
 * Each rule says what it means in plain English, where the law or the county says so, and
 * whether we confirmed that by reading the cited page. Nothing here is legal or tax advice.
 *
 * status:
 *  - "verified":   we opened the cited page(s) and they support the statement.
 *  - "repealed":   the rule was real, but the law no longer says it. Kept so nobody re-adds it by mistake.
 *  - "unverified": we could not confirm it. The worker must not rely on it. (None right now.)
 *
 * To add a rule: open its source, confirm the page says what the statement says, then add it here.
 * The test in rules.test.ts fails if a rule is missing a source URL.
 */

export type RuleStatus = "verified" | "repealed" | "unverified";

export type SourceLink = { label: string; url: string };

export type TaxRule = {
  id: string;
  /** Plain English. */
  statement: string;
  /** A number or list the code reads (for example the 40% assessment ratio). */
  value?: number | readonly string[];
  /** Legal or official citation. */
  citation: string;
  /** The main source page. */
  sourceUrl: string;
  /** Other pages that support the rule, or that were needed to confirm it. */
  alsoSupportedBy?: readonly SourceLink[];
  /** Date we last opened the sources (YYYY-MM-DD). */
  retrievedOn: string;
  status: RuleStatus;
  /** What we found when we checked, especially if it differs from what we expected. */
  verificationNote?: string;
};

const RETRIEVED = "2026-12-12";

export const GEORGIA_RULES = [
  {
    id: "GA-ASSESS-40",
    statement: "Georgia taxes real property on 40% of its fair market value (the \"assessed value\").",
    value: 0.4,
    citation: "O.C.G.A. § 48-5-7(a)",
    sourceUrl: "https://dor.georgia.gov/property-tax-valuation",
    alsoSupportedBy: [
      { label: "O.C.G.A. § 48-5-7 (text)", url: "https://law.justia.com/codes/georgia/2022/title-48/chapter-5/article-1/section-48-5-7/" },
    ],
    retrievedOn: RETRIEVED,
    status: "verified",
    verificationNote:
      "The Department of Revenue page says property is assessed at 40% of fair market value, citing 48-5-7. The statute text of 48-5-7(a) says the same. Farmland, conservation and similar special programs differ; they don't apply to a typical single-family rental.",
  },
  {
    id: "GA-FMV-DEFINITION",
    statement:
      "Fair market value is the amount a knowledgeable buyer would pay and a willing seller would accept in an arm's-length, bona fide sale. A recent arm's-length sale price is therefore direct evidence of it, though no longer a legal limit (see GA-SALE-CAP).",
    citation: "O.C.G.A. § 48-5-2(3) (2025 text)",
    sourceUrl: "https://law.justia.com/codes/georgia/title-48/chapter-5/article-1/section-48-5-2/",
    retrievedOn: RETRIEVED,
    status: "verified",
    verificationNote:
      "The definition is quoted from the 2025 Code. The second sentence of the statement is our inference from the definition, not statutory text.",
  },
  {
    id: "GA-SALE-CAP",
    statement:
      "REPEALED for tax years 2025 and later. Through tax year 2024, the price of the most recent arm's-length sale was the maximum fair market value for the next tax year. Since January 1, 2025 that is no longer in the statute, so the sale price is evidence of value, not a ceiling, and the assessor could value a home above what you paid.",
    citation:
      "O.C.G.A. § 48-5-2(3) (2022 text). Sentence deleted effective 1/1/2025 by 2024 Ga. Laws p. 20, § 1-1 (HB 581).",
    sourceUrl: "https://law.justia.com/codes/georgia/2022/title-48/chapter-5/article-1/section-48-5-2/",
    alsoSupportedBy: [
      { label: "O.C.G.A. § 48-5-2 (2025 text, with the deletion noted)", url: "https://law.justia.com/codes/georgia/title-48/chapter-5/article-1/section-48-5-2/" },
      { label: "O.C.G.A. § 48-5-2 (2024 text, which no longer has the sentence)", url: "https://law.justia.com/codes/georgia/2024/title-48/chapter-5/article-1/section-48-5-2/" },
      { label: "HB 581 as passed (2024)", url: "https://gov.georgia.gov/document/2024-signed-legislation/hb-581/download" },
    ],
    retrievedOn: RETRIEVED,
    status: "repealed",
    verificationNote:
      "The cited 2022 page does contain the rule. But the 2024 and 2025 editions of 48-5-2(3) do not, and the 2025 edition's amendment note says the 2024 amendment (effective 1/1/2025) \"deleted the former fourth sentence in paragraph (3)\", quoting it. A later 2025 act changed only a different paragraph. Some older Department of Revenue training PDFs still quote the old sentence; they appear out of date.",
  },
  {
    id: "GA-JAN1",
    statement:
      "Property tax is charged to whoever owns the property on January 1 of the tax year, and tax bills are not prorated by the county. A buyer who closes later in the year is usually billed from the following year; any split with the seller is a matter of the sale contract.",
    citation: "O.C.G.A. §§ 48-5-9 and 48-5-10",
    sourceUrl: "https://law.justia.com/codes/georgia/2022/title-48/chapter-5/article-1/section-48-5-9/",
    alsoSupportedBy: [
      { label: "O.C.G.A. § 48-5-10 (returns are for property held on January 1)", url: "https://law.justia.com/codes/georgia/2022/title-48/chapter-5/article-1/section-48-5-10/" },
      { label: "Georgia DOR: taxes are charged against the owner on January 1", url: "https://dor.georgia.gov/property-tax-valuation" },
      { label: "Fulton Tax Commissioner: bill issued to the owner of record as of January 1, not prorated", url: "https://www.fultoncountytaxes.org/home/office" },
    ],
    retrievedOn: RETRIEVED,
    status: "verified",
    verificationNote:
      "48-5-9 by itself says taxes are charged against the owner, but does not mention January 1. The date comes from 48-5-10 (each return is for property held on January 1) and is stated by the Department of Revenue (citing 48-5-9) and the Fulton Tax Commissioner. The contract-proration part of the statement is general practice, not from these sources.",
  },
  {
    id: "GA-HOMESTEAD",
    statement:
      "A homestead exemption requires that the owner own the home and actually live in it as their permanent residence on January 1. A rental has none. The HB 581 \"floating\" homestead exemption (which limits yearly increases in taxable value) is granted only on a person's homestead, so it does not apply to rentals either.",
    citation: "O.C.G.A. § 48-5-40(3), (3)(K); O.C.G.A. § 48-5-44.2(a)(4), (b)(1) (HB 581, 2024)",
    sourceUrl: "https://law.justia.com/codes/georgia/title-48/chapter-5/article-2/part-1/section-48-5-40/",
    alsoSupportedBy: [
      { label: "O.C.G.A. § 48-5-44.2 (base year homestead exemption)", url: "https://law.justia.com/codes/georgia/title-48/chapter-5/article-2/part-1/section-48-5-44-2/" },
      { label: "HB 581 as passed (2024)", url: "https://gov.georgia.gov/document/2024-signed-legislation/hb-581/download" },
    ],
    retrievedOn: RETRIEVED,
    status: "verified",
    verificationNote:
      "48-5-40(3) defines homestead as property \"owned by and in possession of the applicant on January 1\" and \"upon which the applicant resides\"; (3)(K) requires actual occupancy as the permanent residence. 48-5-44.2 grants the exemption \"on that person's homestead\" and defines homestead by 48-5-40 (the 2025 text adds a primary-residence limit). Local governments can opt out of the HB 581 exemption.",
  },
  {
    id: "GA-HB581-NO-TRANSFER",
    statement:
      "The seller's HB 581 homestead exemption does not pass to the buyer. After a sale, the home's assessed value is whatever the law and the assessor set, not the seller's capped value. (The only exception is a surviving spouse who keeps living there.)",
    citation: "O.C.G.A. § 48-5-44.2(b)(2), (c)",
    sourceUrl: "https://law.justia.com/codes/georgia/title-48/chapter-5/article-2/part-1/section-48-5-44-2/",
    alsoSupportedBy: [
      { label: "HB 581 as passed (2024)", url: "https://gov.georgia.gov/document/2024-signed-legislation/hb-581/download" },
    ],
    retrievedOn: RETRIEVED,
    status: "verified",
    verificationNote:
      "Subsection (b)(2) says no exemption under this subsection \"shall transfer to any subsequent owner of the property, and the assessed value of the property shall be as provided by law\"; subsection (c) is the surviving-spouse exception.",
  },
  {
    id: "FULTON-BILL-SCOPE",
    statement:
      "The Fulton County tax bill includes the city's own property tax only for Atlanta, Mountain Park, Sandy Springs, Johns Creek, Chattahoochee Hills and South Fulton, plus Union City and Fulton's part of Palmetto from tax year 2025. Other cities' taxes are billed by the cities themselves and will not appear on the county bill.",
    value: ["05", "35", "40", "50", "55", "57", "59", "65"],
    citation: "Fulton County Tax Commissioner; Fulton County news release of 9/11/2025",
    sourceUrl: "https://www.fultoncountytaxes.org/home/office",
    alsoSupportedBy: [
      { label: "Fulton County: county to collect Palmetto and Union City taxes beginning tax year 2025", url: "https://fultoncountyga.gov/News/2025/09/11/Fulton-County-to-Collect-Palmetto-and-Union-City-Property-Taxes" },
      { label: "Fulton County Tax Commissioner page (older list, without South Fulton)", url: "https://fultoncountyga.gov/inside-fulton-county/fulton-county-departments/tax-commissioner" },
    ],
    retrievedOn: RETRIEVED,
    status: "verified",
    verificationNote:
      "DIFFERS FROM THE ORIGINAL BRIEF, which listed five cities. The Tax Commissioner's own site lists six (it adds South Fulton), and the county's 9/11/2025 notice adds Union City and Palmetto's Fulton portion beginning tax year 2025. One older county page still lists only the original five. The list is verified; \"other cities bill separately\" is inferred from it, since no page states it outright (only that Palmetto residents in Coweta County keep a separate city bill). Value lists the two-digit tax-district prefixes of the cities on the county bill.",
  },
] as const satisfies readonly TaxRule[];

export type RuleId = (typeof GEORGIA_RULES)[number]["id"];

export function getRule(id: RuleId): TaxRule {
  const rules: readonly TaxRule[] = GEORGIA_RULES;
  const rule = rules.find((r) => r.id === id);
  if (!rule) throw new Error(`Unknown tax rule ${id}`);
  return rule;
}

/** Reads a rule's numeric value, throwing if the rule has none (a coding mistake, caught by tests). */
export function ruleNumber(id: RuleId): number {
  const value = getRule(id).value;
  if (typeof value !== "number") throw new Error(`Rule ${id} has no numeric value`);
  return value;
}

/** Reads a rule's list value. */
export function ruleList(id: RuleId): readonly string[] {
  const value = getRule(id).value;
  if (!Array.isArray(value)) throw new Error(`Rule ${id} has no list value`);
  return value;
}

/** Georgia assesses at 40% of fair market value. Read from GA-ASSESS-40, not hard-coded. */
export const ASSESSMENT_RATIO = ruleNumber("GA-ASSESS-40");
