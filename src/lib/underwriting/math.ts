/**
 * Underwriting math: loan payment, DSCR, cash-on-cash, three cases and the maximum offer.
 * Plain TypeScript. Nothing here comes from a language model.
 *
 * Money is dollars; rates are fractions (0.075 = 7.5%); "monthly" and "annual" are in the names.
 */

/** Loan terms chosen by the product owner on 2026-12-14. The memo must print these. */
export const DEFAULT_LOAN = { downPaymentPct: 0.2, annualRate: 0.075, years: 30 } as const;

/**
 * Operating assumptions. These are NOT sourced facts: they are starting guesses the memo must label as
 * assumptions. Change them here, in one place, when the owner decides different values.
 */
export const DEFAULT_ASSUMPTIONS = {
  vacancyPct: 0.08, // share of the year the home sits empty
  maintenancePct: 0.08, // of collected rent, for repairs and reserves
  managementPct: 0.08, // of collected rent, if a property manager is hired
  annualInsurance: 1800, // placeholder until a quote is entered
  monthlyHoa: 0,
  closingCostPct: 0.03, // of price, paid at purchase
  targetDscr: 1.2, // lenders typically want about 1.0-1.25 or higher
} as const;

export type Loan = { downPaymentPct: number; annualRate: number; years: number };
export type Assumptions = {
  vacancyPct: number;
  maintenancePct: number;
  managementPct: number;
  annualInsurance: number;
  monthlyHoa: number;
  closingCostPct: number;
  targetDscr: number;
};

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Monthly principal-and-interest payment on a fully amortizing loan. */
export function monthlyPayment(principal: number, annualRate: number, years: number): number {
  if (principal < 0 || years <= 0 || annualRate < 0) throw new Error("Loan inputs must be positive.");
  if (principal === 0) return 0;
  const n = years * 12;
  if (annualRate === 0) return round2(principal / n);
  const r = annualRate / 12;
  return round2((principal * r) / (1 - Math.pow(1 + r, -n)));
}

export type DealInput = {
  price: number;
  monthlyRent: number;
  /** Yearly property tax after you buy. Use the tax worker's high figure. */
  annualTax: number;
  loan?: Loan;
  assumptions?: Assumptions;
};

export type DealResult = {
  price: number;
  loanAmount: number;
  cashInvested: number; // down payment + closing costs
  monthlyPrincipalAndInterest: number;
  annualDebtService: number;
  grossAnnualRent: number;
  effectiveAnnualRent: number; // after vacancy
  annualOperatingCosts: number; // tax, insurance, HOA, maintenance, management
  netOperatingIncome: number;
  annualCashFlow: number; // NOI minus debt service
  /**
   * Lender-style DSCR: gross monthly rent / (loan payment + tax + insurance + HOA), the way DSCR loans are
   * usually underwritten. Null if there is no housing payment.
   */
  dscr: number | null;
  /** Stricter investor view: NOI / debt service, after vacancy, maintenance and management. */
  dscrAfterAllCosts: number | null;
  /** Annual cash flow / cash invested. Null if no cash was invested. */
  cashOnCash: number | null;
};

export function underwrite(input: DealInput): DealResult {
  const loan = input.loan ?? DEFAULT_LOAN;
  const a = input.assumptions ?? DEFAULT_ASSUMPTIONS;
  const { price, monthlyRent, annualTax } = input;
  if (!(price > 0)) throw new Error("Price must be above zero.");
  if (monthlyRent < 0 || annualTax < 0) throw new Error("Rent and tax cannot be negative.");

  const loanAmount = round2(price * (1 - loan.downPaymentPct));
  const pi = monthlyPayment(loanAmount, loan.annualRate, loan.years);
  const annualDebtService = round2(pi * 12);
  const cashInvested = round2(price * loan.downPaymentPct + price * a.closingCostPct);

  const grossAnnualRent = round2(monthlyRent * 12);
  const effectiveAnnualRent = round2(grossAnnualRent * (1 - a.vacancyPct));
  const fixedCosts = annualTax + a.annualInsurance + a.monthlyHoa * 12;
  const annualOperatingCosts = round2(
    fixedCosts + effectiveAnnualRent * (a.maintenancePct + a.managementPct),
  );
  const netOperatingIncome = round2(effectiveAnnualRent - annualOperatingCosts);
  const annualCashFlow = round2(netOperatingIncome - annualDebtService);

  const lenderPayment = pi + (annualTax + a.annualInsurance) / 12 + a.monthlyHoa;
  return {
    price,
    loanAmount,
    cashInvested,
    monthlyPrincipalAndInterest: pi,
    annualDebtService,
    grossAnnualRent,
    effectiveAnnualRent,
    annualOperatingCosts,
    netOperatingIncome,
    annualCashFlow,
    dscr: lenderPayment > 0 ? round2(monthlyRent / lenderPayment) : null,
    dscrAfterAllCosts: annualDebtService > 0 ? round2(netOperatingIncome / annualDebtService) : null,
    cashOnCash: cashInvested > 0 ? Math.round((annualCashFlow / cashInvested) * 10000) / 10000 : null,
  };
}

/** How each case bends the base case. Written down so the memo can print them. */
export const CASES = {
  base: { label: "Base", rentFactor: 1, extraVacancyPct: 0, rateAddPct: 0 },
  conservative: { label: "Conservative", rentFactor: 0.9, extraVacancyPct: 0.04, rateAddPct: 0 },
  downside: { label: "Downside", rentFactor: 0.8, extraVacancyPct: 0.1, rateAddPct: 0.01 },
} as const;
export type CaseName = keyof typeof CASES;

export function threeCases(input: DealInput): Record<CaseName, DealResult> {
  const loan = input.loan ?? DEFAULT_LOAN;
  const a = input.assumptions ?? DEFAULT_ASSUMPTIONS;
  const run = (c: (typeof CASES)[CaseName]) =>
    underwrite({
      ...input,
      monthlyRent: input.monthlyRent * c.rentFactor,
      loan: { ...loan, annualRate: loan.annualRate + c.rateAddPct },
      assumptions: { ...a, vacancyPct: Math.min(1, a.vacancyPct + c.extraVacancyPct) },
    });
  return { base: run(CASES.base), conservative: run(CASES.conservative), downside: run(CASES.downside) };
}

export type MaxOffer = {
  /** Highest price (whole dollars) that still meets the target DSCR, or null if even a tiny price fails. */
  maxPrice: number | null;
  targetDscr: number;
  /** Why there is no answer, when maxPrice is null. */
  reason: string | null;
};

/**
 * The most you can pay and still meet the target lender-style DSCR.
 * `taxForPrice` must return the yearly tax at a given price (it changes with the price), for example the tax
 * worker's high figure. DSCR falls as price rises, so a bisection search finds the answer.
 */
export function maxOffer(
  monthlyRent: number,
  taxForPrice: (price: number) => number,
  loan: Loan = DEFAULT_LOAN,
  assumptions: Assumptions = DEFAULT_ASSUMPTIONS,
): MaxOffer {
  const meets = (price: number) => {
    const d = underwrite({ price, monthlyRent, annualTax: taxForPrice(price), loan, assumptions });
    return d.dscr !== null && d.dscr >= assumptions.targetDscr;
  };
  const targetDscr = assumptions.targetDscr;
  if (!meets(1000)) {
    return { maxPrice: null, targetDscr, reason: "Even at a very low price the rent does not cover the payment at the target DSCR." };
  }
  let lo = 1000;
  let hi = 1000;
  while (meets(hi) && hi < 1e9) hi *= 2;
  if (meets(hi)) return { maxPrice: null, targetDscr, reason: "No upper limit found; check the inputs." };
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (meets(mid)) lo = mid;
    else hi = mid;
  }
  return { maxPrice: lo, targetDscr, reason: null };
}
