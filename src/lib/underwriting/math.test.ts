import { describe, expect, it } from "vitest";
import { CASES, DEFAULT_ASSUMPTIONS, DEFAULT_LOAN, maxOffer, monthlyPayment, threeCases, underwrite } from "./math";

// Expected values below were worked out separately in Python, not copied from this code's output.

describe("defaults chosen by the owner", () => {
  it("are 20% down, 7.5% and 30 years", () => {
    expect(DEFAULT_LOAN).toEqual({ downPaymentPct: 0.2, annualRate: 0.075, years: 30 });
  });
});

describe("monthlyPayment", () => {
  it("matches the textbook $599.55 for $100,000 at 6% over 30 years", () => {
    expect(monthlyPayment(100000, 0.06, 30)).toBe(599.55);
  });
  it("is $1,678.11 for $240,000 at 7.5% over 30 years", () => {
    expect(monthlyPayment(240000, 0.075, 30)).toBe(1678.11);
  });
  it("handles a zero rate and a zero loan", () => {
    expect(monthlyPayment(120000, 0, 10)).toBe(1000);
    expect(monthlyPayment(0, 0.075, 30)).toBe(0);
  });
  it("rejects nonsense", () => {
    expect(() => monthlyPayment(-1, 0.07, 30)).toThrow();
    expect(() => monthlyPayment(1000, 0.07, 0)).toThrow();
  });
});

describe("underwrite: $300,000 home, $2,500 rent, Atlanta tax $4,909.08", () => {
  const r = underwrite({ price: 300000, monthlyRent: 2500, annualTax: 4909.08 });
  it("sizes the loan and cash in", () => {
    expect(r.loanAmount).toBe(240000);
    expect(r.cashInvested).toBe(69000); // 60,000 down + 9,000 closing
    expect(r.monthlyPrincipalAndInterest).toBe(1678.11);
    expect(r.annualDebtService).toBe(20137.32);
  });
  it("computes income and costs", () => {
    expect(r.effectiveAnnualRent).toBe(27600); // 30,000 less 8% vacancy
    expect(r.annualOperatingCosts).toBe(11125.08); // 4,909.08 + 1,800 + 16% of 27,600
    expect(r.netOperatingIncome).toBe(16474.92);
    expect(r.annualCashFlow).toBe(-3662.4);
  });
  it("computes DSCR and cash-on-cash", () => {
    expect(r.dscr).toBe(1.12); // 2,500 / (1,678.11 + (4,909.08 + 1,800) / 12)
    expect(r.dscrAfterAllCosts).toBe(0.82); // 16,474.92 / 20,137.32
    expect(r.cashOnCash).toBe(-0.0531);
  });
  it("rejects bad input", () => {
    expect(() => underwrite({ price: 0, monthlyRent: 1, annualTax: 1 })).toThrow();
    expect(() => underwrite({ price: 1, monthlyRent: -1, annualTax: 1 })).toThrow();
  });
});

describe("threeCases", () => {
  const c = threeCases({ price: 300000, monthlyRent: 2500, annualTax: 4909.08 });
  it("base equals a plain underwrite", () => {
    expect(c.base).toEqual(underwrite({ price: 300000, monthlyRent: 2500, annualTax: 4909.08 }));
  });
  it("gets worse from base to conservative to downside", () => {
    expect(c.conservative.dscr!).toBeLessThan(c.base.dscr!);
    expect(c.downside.dscr!).toBeLessThan(c.conservative.dscr!);
    expect(c.downside.annualCashFlow).toBeLessThan(c.conservative.annualCashFlow);
  });
  it("applies the documented adjustments", () => {
    expect(CASES.downside).toMatchObject({ rentFactor: 0.8, extraVacancyPct: 0.1, rateAddPct: 0.01 });
    // downside: rent 2,000 at 8.5%: P&I on 240,000 is 1,845.39
    expect(c.downside.monthlyPrincipalAndInterest).toBe(1845.39);
    expect(c.downside.dscr).toBe(0.83); // 2,000 / (1,845.39 + 6,709.08 / 12) = 0.832
  });
});

describe("maxOffer", () => {
  const mills = 40.909;
  const tax = (p: number) => (0.4 * p * mills) / 1000;
  it("finds the price where DSCR just meets the target", () => {
    const m = maxOffer(2500, tax);
    expect(m.maxPrice).not.toBeNull();
    const at = underwrite({ price: m.maxPrice!, monthlyRent: 2500, annualTax: tax(m.maxPrice!) });
    const over = underwrite({ price: m.maxPrice! + 1, monthlyRent: 2500, annualTax: tax(m.maxPrice! + 1) });
    expect(at.dscr!).toBeGreaterThanOrEqual(DEFAULT_ASSUMPTIONS.targetDscr);
    expect(over.dscr!).toBeLessThan(DEFAULT_ASSUMPTIONS.targetDscr);
  });
  it("is lower for lower rent", () => {
    expect(maxOffer(2000, tax).maxPrice!).toBeLessThan(maxOffer(2500, tax).maxPrice!);
  });
  it("says so when no price works", () => {
    const m = maxOffer(100, tax);
    expect(m.maxPrice).toBeNull();
    expect(m.reason).toMatch(/does not cover/);
  });
});
