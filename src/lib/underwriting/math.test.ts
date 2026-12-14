import { describe, expect, it } from "vitest";
import { UNDERWRITING_DEFAULTS } from "@/lib/defaults";
import {
  caseSetup,
  computeMetrics,
  DEFAULT_LOAN,
  defaultCosts,
  maxOffer,
  monthlyPayment,
  runCase,
  yearlyDebtService,
  type CostAssumptions,
} from "./math";

// Expected values below were worked out separately in Python, not copied from this code's output.

describe("1. loan math", () => {
  it("matches the textbook $599.55 a month for $100,000 at 6% over 30 years", () => {
    expect(monthlyPayment(100000, 0.06, 30)).toBe(599.55);
  });
  it("yearly debt service is twelve payments", () => {
    expect(yearlyDebtService(100000, 0.06, 30)).toBe(7194.6);
    expect(monthlyPayment(240000, 0.075, 30)).toBe(1678.11);
  });
  it("handles a zero rate and a zero loan, and rejects nonsense", () => {
    expect(monthlyPayment(120000, 0, 10)).toBe(1000);
    expect(monthlyPayment(0, 0.075, 30)).toBe(0);
    expect(() => monthlyPayment(-1, 0.07, 30)).toThrow();
    expect(() => monthlyPayment(1000, 0.07, 0)).toThrow();
  });
});

describe("defaults come from src/lib/defaults.ts and each has a source", () => {
  const walk = (obj: unknown, path: string, out: string[]) => {
    if (obj && typeof obj === "object") {
      const o = obj as Record<string, unknown>;
      if ("value" in o && "source" in o) {
        const s = o.source as { kind: string; url?: string; date?: string; retrievedOn?: string };
        const ok =
          (s.kind === "url" && /^https:\/\//.test(s.url ?? "") && !!s.retrievedOn) ||
          (s.kind !== "url" && !!s.date && /^\d{4}-\d{2}-\d{2}$/.test(s.date));
        if (!ok) out.push(path);
      } else for (const [k, v] of Object.entries(o)) walk(v, `${path}.${k}`, out);
    }
  };
  it("no default lacks a URL or a dated decision", () => {
    const missing: string[] = [];
    walk(UNDERWRITING_DEFAULTS, "defaults", missing);
    expect(missing).toEqual([]);
  });
  it("uses the owner's loan terms: 20% down, 7.5%, 30 years", () => {
    expect(DEFAULT_LOAN).toEqual({ downPaymentPct: 0.2, annualRate: 0.075, years: 30 });
  });
});

describe("2 and 3. costs and metrics: $300,000 home, $2,500 rent, tax $4,909.08", () => {
  const m = computeMetrics({ price: 300000, monthlyRent: 2500, annualTax: 4909.08, loan: DEFAULT_LOAN, costs: defaultCosts() });
  it("sizes the loan and the cash in", () => {
    expect(m.loanAmount).toBe(240000);
    expect(m.cashInvested).toBe(69000); // 60,000 down + 9,000 closing (3%)
    expect(m.monthlyPayment).toBe(1678.11);
    expect(m.yearlyDebtService).toBe(20137.32);
  });
  it("applies each cost line as a percentage of collected rent", () => {
    expect(m.collectedRent).toBe(27600); // 30,000 less 8% vacancy
    expect(m.repairs).toBe(2208); // 8%
    expect(m.capex).toBe(1380); // 5%
    expect(m.management).toBe(2208); // 8%
    expect(m.insurance).toBe(1532);
    expect(m.totalOperatingCosts).toBe(12237.08); // 4,909.08 + 1,532 + 2,208 + 1,380 + 2,208
  });
  it("computes NOI, DSCR (NOI / debt service), cash flow and cash-on-cash", () => {
    expect(m.noi).toBe(15362.92);
    expect(m.dscr).toBe(0.76); // 15,362.92 / 20,137.32
    expect(m.annualCashFlow).toBe(-4774.4);
    expect(m.cashOnCash).toBe(-0.0692); // -4,774.40 / 69,000
  });
  it("uses a user's insurance quote when given and labels the default an estimate", () => {
    expect(defaultCosts().insuranceSource).toBe("estimate");
    expect(defaultCosts(2000)).toMatchObject({ annualInsurance: 2000, insuranceSource: "user quote" });
  });
  it("rejects bad input", () => {
    const base = { monthlyRent: 1, annualTax: 1, loan: DEFAULT_LOAN, costs: defaultCosts() };
    expect(() => computeMetrics({ ...base, price: 0 })).toThrow();
    expect(() => computeMetrics({ ...base, price: 1, monthlyRent: -1 })).toThrow();
  });
});

describe("4. three cases list exactly what they changed", () => {
  const rent = { low: 2200, mid: 2500 };
  const costs: CostAssumptions = defaultCosts();
  const base = caseSetup("base", rent, DEFAULT_LOAN, costs);
  const cons = caseSetup("conservative", rent, DEFAULT_LOAN, costs);
  const down = caseSetup("downside", rent, DEFAULT_LOAN, costs);

  it("base: mid rent, default costs, no changes", () => {
    expect(base.monthlyRent).toBe(2500);
    expect(base.loan).toEqual(DEFAULT_LOAN);
    expect(base.costs).toEqual(costs);
    expect(base.changes).toEqual([]);
  });
  it("conservative: low rent and rate +0.50 points, nothing else", () => {
    expect(cons.monthlyRent).toBe(2200);
    expect(cons.loan.annualRate).toBeCloseTo(0.08, 10);
    expect(cons.loan.downPaymentPct).toBe(DEFAULT_LOAN.downPaymentPct);
    expect(cons.costs).toEqual(costs);
    expect(cons.changes).toHaveLength(2);
    expect(cons.changes.join(" ")).toMatch(/\$2,200 \(low rent\) instead of \$2,500/);
    expect(cons.changes.join(" ")).toMatch(/8% instead of 7\.5% \(\+0\.50 points\)/);
  });
  it("downside: low rent minus 10%, rate +1.00 point, vacancy doubled, insurance +25%", () => {
    expect(down.monthlyRent).toBe(1980); // 2,200 x 0.9
    expect(down.loan.annualRate).toBeCloseTo(0.085, 10);
    expect(down.costs.vacancyPct).toBeCloseTo(0.16, 10);
    expect(down.costs.annualInsurance).toBe(1915); // 1,532 x 1.25
    expect(down.costs.repairsPct).toBe(costs.repairsPct);
    expect(down.changes).toHaveLength(4);
  });
  it("says so when low and mid rent are the same", () => {
    const same = caseSetup("conservative", { low: 2500, mid: 2500 }, DEFAULT_LOAN, costs);
    expect(same.changes[0]).toMatch(/rent does not change/);
  });
  it("gets worse from base to conservative to downside", () => {
    const at = (s: typeof base) => runCase(s, 300000, 4909.08);
    expect(at(cons).dscr!).toBeLessThan(at(base).dscr!);
    expect(at(down).dscr!).toBeLessThan(at(cons).dscr!);
  });
});

describe("5. maxOffer (conservative case, both targets, binary search to the nearest $1,000)", () => {
  /**
   * A test you can check by hand. Strip everything but the loan: no tax, no insurance, no vacancy,
   * no repairs, capex or management, no closing costs. Rent is $1,500 low and mid, so NOI = 1,500 x 12 = $18,000.
   * The conservative rate is 7.5% + 0.5 = 8%. A 30-year loan at 8% costs $7.3376 a month per $1,000 borrowed.
   * You put 20% down, so you borrow 80% of the price.
   *   Price $255,000: loan $204,000 -> payment about $1,496.88 a month, $17,962.56 a year. NOI covers it (DSCR 1.002).
   *   Price $256,000: loan $204,800 -> payment about $1,502.75 a month, $18,033.00 a year. NOI does not (DSCR 0.998).
   * So with a DSCR target of 1.0 and a cash-on-cash target of 0, the answer is $255,000.
   */
  const bare: CostAssumptions = {
    vacancyPct: 0,
    repairsPct: 0,
    capexPct: 0,
    managementPct: 0,
    closingCostPct: 0,
    annualInsurance: 0,
    insuranceSource: "estimate",
  };
  const rent = { low: 1500, mid: 1500 };
  const noTax = () => 0;

  it("finds $255,000 when the DSCR target of 1.0 limits it (hand-checkable)", () => {
    const r = maxOffer({ rent, taxForPrice: noTax, loan: DEFAULT_LOAN, costs: bare, targets: { dscr: 1.0, cashOnCash: 0 } });
    expect(r.maxPrice).toBe(255000);
    expect(r.limitedBy).toContain("DSCR");
  });
  it("finds $223,000 when a 5% cash-on-cash target limits it", () => {
    const r = maxOffer({ rent, taxForPrice: noTax, loan: DEFAULT_LOAN, costs: bare, targets: { dscr: 0.5, cashOnCash: 0.05 } });
    expect(r.maxPrice).toBe(223000);
    expect(r.limitedBy).toEqual(["cash-on-cash"]);
  });
  it("the answer passes both targets and $1,000 more fails one", () => {
    const targets = { dscr: 1.2, cashOnCash: 0.08 };
    const tax = (p: number) => (0.4 * p * 30.85) / 1000; // grows with price, so the search must re-run the tax
    const costs = defaultCosts();
    const r = maxOffer({ rent: { low: 2400, mid: 2600 }, taxForPrice: tax, loan: DEFAULT_LOAN, costs, targets });
    const setup = caseSetup("conservative", { low: 2400, mid: 2600 }, DEFAULT_LOAN, costs);
    if (r.maxPrice === null) throw new Error(r.reason ?? "no answer");
    const at = runCase(setup, r.maxPrice, tax(r.maxPrice));
    const over = runCase(setup, r.maxPrice + 1000, tax(r.maxPrice + 1000));
    expect(at.dscr!).toBeGreaterThanOrEqual(targets.dscr);
    expect(at.cashOnCash!).toBeGreaterThanOrEqual(targets.cashOnCash);
    expect(over.dscr! >= targets.dscr && over.cashOnCash! >= targets.cashOnCash).toBe(false);
    expect(r.maxPrice % 1000).toBe(0);
  });
  it("is lower for lower rent", () => {
    const targets = { dscr: 1.0, cashOnCash: 0 };
    const hi = maxOffer({ rent: { low: 1800, mid: 1800 }, taxForPrice: noTax, loan: DEFAULT_LOAN, costs: bare, targets });
    const lo = maxOffer({ rent, taxForPrice: noTax, loan: DEFAULT_LOAN, costs: bare, targets });
    expect(lo.maxPrice!).toBeLessThan(hi.maxPrice!);
  });
  it("says so when no price works, and rejects bad targets", () => {
    const r = maxOffer({ rent: { low: 100, mid: 100 }, taxForPrice: (p) => p * 0.01, loan: DEFAULT_LOAN, costs: defaultCosts(), targets: { dscr: 1.2, cashOnCash: 0.08 } });
    expect(r.maxPrice).toBeNull();
    expect(r.reason).toMatch(/no price meets both targets/);
    expect(() => maxOffer({ rent, taxForPrice: noTax, loan: DEFAULT_LOAN, costs: bare, targets: { dscr: 1, cashOnCash: -0.1 } })).toThrow();
  });
});
