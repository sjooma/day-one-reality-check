/**
 * Placeholder defaults for the optional "Advanced" fields.
 * These are starting guesses, not advice. The owner will confirm the final
 * values; until then every default is shown to the user on the form.
 * The insurance quote has no default on purpose: leaving it blank means
 * "use our estimate", which is added in a later step.
 */
export const DEAL_DEFAULTS = {
  bedrooms: 3,
  downPaymentPercent: 25,
  interestRatePercent: 7.25,
  loanTermYears: 30,
} as const;
