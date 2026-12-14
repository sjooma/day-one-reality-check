/**
 * Underwriting math: loan payment, costs, NOI, DSCR, cash flow, cash-on-cash, three cases and the maximum offer.
 * Plain TypeScript. No language model is used anywhere in this folder.
 *
 * Money is in dollars. Rates and percentages are fractions (0.075 = 7.5%).
 */
import { UNDERWRITING_DEFAULTS as D } from "@/lib/defaults";
import { formatUsd } from "@/lib/format";

const round2 = (n: number) => Math.round(n * 100) / 100;

/** 1. Loan math */

/** Monthly principal-and-interest payment on a fully amortizing loan (standard amortization). */
export function monthlyPayment(loan: number, annualRate: number, years: number): number {
  if (loan < 0 || years <= 0 || annualRate < 0) throw new Error("Loan inputs must be positive.");
  if (loan === 0) return 0;
  const n = years * 12;
  if (annualRate === 0) return round2(loan / n);
  const r = annualRate / 12;
  return round2((loan * r) / (1 - Math.pow(1 + r, -n)));
}

/** What you pay the lender in a year: twelve monthly payments. */
export function yearlyDebtService(loan: number, annualRate: number, years: number): number {
  return round2(monthlyPayment(loan, annualRate, years) * 12);
}

/** 2. Costs */

export type LoanTerms = { downPaymentPct: number; annualRate: number; years: number };

export type CostAssumptions = {
  vacancyPct: number;
  repairsPct: number;
  capexPct: number;
  managementPct: number;
  closingCostPct: number;
  /** Yearly insurance, from the user's quote or our estimate. */
  annualInsurance: number;
  insuranceSource: "user quote" | "estimate";
};

export const DEFAULT_LOAN: LoanTerms = {
  downPaymentPct: D.loan.downPaymentPct.value,
  annualRate: D.loan.annualRate.value,
  years: D.loan.years.value,
};

export function defaultCosts(insuranceQuote?: number | null): CostAssumptions {
  const quoted = typeof insuranceQuote === "number" && insuranceQuote > 0;
  return {
    vacancyPct: D.vacancyPct.value,
    repairsPct: D.repairsPct.value,
    capexPct: D.capexPct.value,
    managementPct: D.managementPct.value,
    closingCostPct: D.closingCostPct.value,
    annualInsurance: quoted ? insuranceQuote : D.insuranceEstimate.value,
    insuranceSource: quoted ? "user quote" : "estimate",
  };
}

export const DEFAULT_TARGETS = { dscr: D.targetDscr.value, cashOnCash: D.targetCashOnCash.value };
export type Targets = { dscr: number; cashOnCash: number };

/** 3. Metrics */

export type DealInput = {
  price: number;
  monthlyRent: number;
  /** Yearly property tax after you buy. Use the tax worker's HIGH figure. */
  annualTax: number;
  loan: LoanTerms;
  costs: CostAssumptions;
};

export type Metrics = {
  price: number;
  monthlyRent: number;
  annualRate: number;
  downPayment: number;
  loanAmount: number;
  closingCosts: number;
  /** Down payment plus closing costs. */
  cashInvested: number;
  monthlyPayment: number;
  yearlyDebtService: number;
  grossAnnualRent: number;
  vacancyLoss: number;
  collectedRent: number;
  propertyTax: number;
  insurance: number;
  repairs: number;
  capex: number;
  management: number;
  totalOperatingCosts: number;
  /** Collected rent minus operating costs. */
  noi: number;
  /** NOI divided by yearly debt service. Null when there is no loan. */
  dscr: number | null;
  /** NOI minus yearly debt service. */
  annualCashFlow: number;
  /** Cash flow divided by (down payment + closing costs). Null if no cash was invested. */
  cashOnCash: number | null;
};

export function computeMetrics(input: DealInput): Metrics {
  const { price, monthlyRent, annualTax, loan, costs } = input;
  if (!(price > 0)) throw new Error("Price must be above zero.");
  if (monthlyRent < 0 || annualTax < 0) throw new Error("Rent and tax cannot be negative.");

  const downPayment = round2(price * loan.downPaymentPct);
  const loanAmount = round2(price - downPayment);
  const closingCosts = round2(price * costs.closingCostPct);
  const cashInvested = round2(downPayment + closingCosts);
  const payment = monthlyPayment(loanAmount, loan.annualRate, loan.years);
  const debtService = yearlyDebtService(loanAmount, loan.annualRate, loan.years);

  const grossAnnualRent = round2(monthlyRent * 12);
  const vacancyLoss = round2(grossAnnualRent * costs.vacancyPct);
  const collectedRent = round2(grossAnnualRent - vacancyLoss);
  const repairs = round2(collectedRent * costs.repairsPct);
  const capex = round2(collectedRent * costs.capexPct);
  const management = round2(collectedRent * costs.managementPct);
  const totalOperatingCosts = round2(annualTax + costs.annualInsurance + repairs + capex + management);
  const noi = round2(collectedRent - totalOperatingCosts);
  const annualCashFlow = round2(noi - debtService);

  return {
    price,
    monthlyRent,
    annualRate: loan.annualRate,
    downPayment,
    loanAmount,
    closingCosts,
    cashInvested,
    monthlyPayment: payment,
    yearlyDebtService: debtService,
    grossAnnualRent,
    vacancyLoss,
    collectedRent,
    propertyTax: round2(annualTax),
    insurance: costs.annualInsurance,
    repairs,
    capex,
    management,
    totalOperatingCosts,
    noi,
    dscr: debtService > 0 ? round2(noi / debtService) : null,
    annualCashFlow,
    cashOnCash: cashInvested > 0 ? Math.round((annualCashFlow / cashInvested) * 10000) / 10000 : null,
  };
}

/** 4. Three cases, each listing exactly what it changed */

export type CaseName = "base" | "conservative" | "downside";

export type CaseSetup = {
  name: CaseName;
  monthlyRent: number;
  loan: LoanTerms;
  costs: CostAssumptions;
  /** Plain-English list of every change from the base case. Empty for the base case. */
  changes: string[];
};

export type RentRange = { low: number; mid: number };

/**
 * base: mid rent, default costs.
 * conservative: low rent, interest rate +0.50 points.
 * downside: low rent minus 10%, rate +1.00 point, vacancy doubled, insurance +25%.
 */
export function caseSetup(name: CaseName, rent: RentRange, loan: LoanTerms, costs: CostAssumptions): CaseSetup {
  const c = D.cases;
  if (name === "base") return { name, monthlyRent: rent.mid, loan, costs, changes: [] };

  const changes: string[] = [];
  const rentNote = (value: number, label: string) =>
    value === rent.mid
      ? `Rent: ${formatUsd(value)} (${label}); the low and mid rents are the same in this estimate, so rent does not change.`
      : `Rent: ${formatUsd(value)} (${label}) instead of ${formatUsd(rent.mid)} (mid rent).`;
  const pct = (n: number) => `${Math.round(n * 1000) / 10}%`;
  const points = (n: number) => `${n.toFixed(2)} points`;

  if (name === "conservative") {
    changes.push(rentNote(rent.low, "low rent"));
    const rate = loan.annualRate + c.conservativeRateAddPoints.value / 100;
    changes.push(`Interest rate: ${pct(rate)} instead of ${pct(loan.annualRate)} (+${points(c.conservativeRateAddPoints.value)}).`);
    return { name, monthlyRent: rent.low, loan: { ...loan, annualRate: rate }, costs, changes };
  }

  const downsideRent = Math.round(rent.low * (1 - c.downsideRentHaircut.value) * 100) / 100;
  changes.push(
    `Rent: ${formatUsd(downsideRent)} (low rent ${formatUsd(rent.low)} minus ${pct(c.downsideRentHaircut.value)}) instead of ${formatUsd(rent.mid)} (mid rent).`,
  );
  const rate = loan.annualRate + c.downsideRateAddPoints.value / 100;
  changes.push(`Interest rate: ${pct(rate)} instead of ${pct(loan.annualRate)} (+${points(c.downsideRateAddPoints.value)}).`);
  const vacancy = Math.min(1, costs.vacancyPct * c.downsideVacancyMultiplier.value);
  changes.push(`Vacancy: ${pct(vacancy)} instead of ${pct(costs.vacancyPct)} (doubled).`);
  const insurance = round2(costs.annualInsurance * c.downsideInsuranceMultiplier.value);
  changes.push(`Insurance: ${formatUsd(insurance)} instead of ${formatUsd(costs.annualInsurance)} (+25%).`);
  return {
    name,
    monthlyRent: downsideRent,
    loan: { ...loan, annualRate: rate },
    costs: { ...costs, vacancyPct: vacancy, annualInsurance: insurance },
    changes,
  };
}

export function runCase(setup: CaseSetup, price: number, annualTax: number): Metrics {
  return computeMetrics({ price, monthlyRent: setup.monthlyRent, annualTax, loan: setup.loan, costs: setup.costs });
}

/** 5. Maximum offer */

export type MaxOffer = {
  /** Highest price, to the nearest $1,000 below, where the conservative case meets both targets. Null if none. */
  maxPrice: number | null;
  /** At maxPrice + $1,000, which target(s) fail. This is what limits the offer. */
  limitedBy: ("DSCR" | "cash-on-cash")[];
  reason: string | null;
};

const STEP = 1000;
const CEILING = 20_000_000;

/**
 * The highest price at which the CONSERVATIVE case meets both the DSCR target and the cash-on-cash target.
 * Price changes the tax, the loan and the down payment, so this is found by binary search (not algebra), to the
 * nearest $1,000. `taxForPrice` must return the yearly tax at that price (the tax worker's HIGH figure).
 * The search assumes that a price that fails keeps failing at higher prices, which holds for a cash-on-cash target of 0 or more.
 */
export function maxOffer(args: {
  rent: RentRange;
  taxForPrice: (price: number) => number;
  loan: LoanTerms;
  costs: CostAssumptions;
  targets: Targets;
}): MaxOffer {
  const { rent, taxForPrice, loan, costs, targets } = args;
  if (targets.cashOnCash < 0 || targets.dscr <= 0) throw new Error("Targets must be positive (cash-on-cash may be zero).");
  const setup = caseSetup("conservative", rent, loan, costs);

  const check = (price: number) => {
    const m = runCase(setup, price, taxForPrice(price));
    // Compare the unrounded ratios with the targets: a DSCR of 0.998 must not pass as "1.00".
    const dscrOk = m.yearlyDebtService > 0 && m.noi / m.yearlyDebtService >= targets.dscr;
    const cocOk = m.cashInvested > 0 && m.annualCashFlow / m.cashInvested >= targets.cashOnCash;
    return { ok: dscrOk && cocOk, dscrOk, cocOk };
  };

  if (!check(STEP).ok) {
    return { maxPrice: null, limitedBy: [], reason: "In the conservative case no price meets both targets: the rent cannot cover the costs and the loan." };
  }
  // Find a failing price above, doubling, then bisect in $1,000 units.
  let lo = 1; // units of $1,000 that pass
  let hi = 2;
  while (check(hi * STEP).ok) {
    lo = hi;
    hi *= 2;
    if (hi * STEP > CEILING) return { maxPrice: null, limitedBy: [], reason: "No upper limit found below $20 million; check the inputs." };
  }
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (check(mid * STEP).ok) lo = mid;
    else hi = mid;
  }
  const over = check(hi * STEP);
  const limitedBy: MaxOffer["limitedBy"] = [];
  if (!over.dscrOk) limitedBy.push("DSCR");
  if (!over.cocOk) limitedBy.push("cash-on-cash");
  return { maxPrice: lo * STEP, limitedBy, reason: null };
}
