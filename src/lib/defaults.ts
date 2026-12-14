/**
 * Placeholder defaults for the optional "Advanced" fields.
 * These are starting guesses, not advice. The owner will confirm the final
 * values; until then every default is shown to the user on the form.
 * The insurance quote has no default on purpose: leaving it blank means
 * "use our estimate" (see UNDERWRITING_DEFAULTS.insuranceEstimate).
 */
export const DEAL_DEFAULTS = {
  bedrooms: 3,
  downPaymentPercent: 20,
  interestRatePercent: 7.5,
  loanTermYears: 30,
} as const;

/** Where a default came from. Every default must have one. */
export type DefaultSource =
  | { kind: "owner decision"; date: string; note: string }
  | { kind: "url"; url: string; retrievedOn: string; note: string }
  /** A starting value proposed by the builder. It is NOT the owner's decision until its kind is changed to "owner decision" with a date. */
  | { kind: "proposed, awaiting owner decision"; date: string; note: string };

export type SourcedDefault = { value: number; source: DefaultSource };

const OWNER_LOAN: DefaultSource = {
  kind: "owner decision",
  date: "2026-12-14",
  note: "Chosen by the owner: 20% down, 7.5% rate, 30-year term.",
};
const OWNER_CASES: DefaultSource = {
  kind: "owner decision",
  date: "2026-12-14",
  note: "The three cases were specified by the owner in the underwriting prompt.",
};
const PROPOSED = (note: string): DefaultSource => ({
  kind: "proposed, awaiting owner decision",
  date: "2026-12-14",
  note,
});

/**
 * Everything the underwriting math assumes. Percentages are fractions (0.08 = 8%).
 * Each value carries its source so the memo can print it.
 */
export const UNDERWRITING_DEFAULTS = {
  loan: {
    downPaymentPct: { value: DEAL_DEFAULTS.downPaymentPercent / 100, source: OWNER_LOAN },
    annualRate: { value: DEAL_DEFAULTS.interestRatePercent / 100, source: OWNER_LOAN },
    years: { value: DEAL_DEFAULTS.loanTermYears, source: OWNER_LOAN },
  },
  /** Share of gross rent lost to empty months. */
  vacancyPct: {
    value: 0.08,
    source: {
      kind: "url",
      url: "https://www.census.gov/housing/hvs/files/annual25/rvr_state_25.csv",
      retrievedOn: "2026-12-14",
      note: "Census Housing Vacancy Survey, Georgia rental vacancy rate: 6.6% in 2025, 8.3% in 2024 and 2023. 8% is a rounded value chosen by the builder, awaiting owner decision.",
    },
  },
  /** Repairs, as a share of collected rent. */
  repairsPct: {
    value: 0.08,
    source: PROPOSED("Common rule of thumb; no public source found."),
  },
  /** Big-ticket replacements (roof, HVAC), as a share of collected rent. */
  capexPct: {
    value: 0.05,
    source: PROPOSED("Common rule of thumb; no public source found."),
  },
  /** Property manager fee, as a share of collected rent. */
  managementPct: {
    value: 0.08,
    source: PROPOSED("Common rule of thumb for single-family management; no public source found."),
  },
  /** Closing costs, as a share of the price. */
  closingCostPct: {
    value: 0.03,
    source: PROPOSED("Common rule of thumb for buyer closing costs; no public source found."),
  },
  /** Used only when the user gives no insurance quote. Always labelled "estimate". */
  insuranceEstimate: {
    value: 1532,
    source: {
      kind: "url",
      url: "https://www.steadily.com/states/georgia",
      retrievedOn: "2026-12-14",
      note: "Steadily (a landlord insurer) reports a Georgia median landlord policy of about $1,532 a year. Other published figures range from $926 (NAIC data via insurance.com) to $2,100-$2,400 for a $300,000 Atlanta home (Obie). Insurer pages, not government statistics. Replace with a quote.",
    },
  },
  /** DSCR (NOI divided by yearly debt service) the deal must reach. */
  targetDscr: {
    value: 1.2,
    source: PROPOSED("Lenders usually want about 1.0 to 1.25 or higher (the build plan). 1.20 is the builder's pick."),
  },
  /** Cash-on-cash return the deal must reach. */
  targetCashOnCash: {
    value: 0.08,
    source: PROPOSED("No source; 8% is the builder's starting guess."),
  },
  cases: {
    conservativeRateAddPoints: { value: 0.5, source: OWNER_CASES },
    downsideRentHaircut: { value: 0.1, source: OWNER_CASES },
    downsideRateAddPoints: { value: 1.0, source: OWNER_CASES },
    downsideVacancyMultiplier: { value: 2, source: OWNER_CASES },
    downsideInsuranceMultiplier: { value: 1.25, source: OWNER_CASES },
  },
} as const satisfies Record<string, unknown>;
