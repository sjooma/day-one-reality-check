/**
 * Builds the memo: one JSON object holding the whole result, with a source on every number.
 * Pure code: it takes already-fetched data (parcel, rent estimate, millage) and does arithmetic. No language model.
 *
 * Every number appears as { value, sources: [ids], formula? } and each id is defined in the top-level `sources` object.
 */
import { UNDERWRITING_DEFAULTS as D, type DefaultSource } from "@/lib/defaults";
import type { MillageResult } from "@/lib/millage/lookup";
import type { Parcel } from "@/lib/parcel/schema";
import type { RentEstimate } from "@/lib/rent/schema";
import { getRule } from "@/lib/tax/rules/georgia";
import { estimateTax } from "@/lib/tax/worker";
import {
  caseSetup,
  DEFAULT_LOAN,
  DEFAULT_TARGETS,
  defaultCosts,
  maxOffer,
  runCase,
  type CaseName,
  type Metrics,
} from "./math";

export type SourceRef = {
  label: string;
  url: string | null;
  retrievedAt: string | null;
  kind: "public record" | "public data" | "default" | "user input" | "calculation";
  note?: string;
};
export type Sourced = { value: number; sources: string[]; formula?: string };

export type Memo = {
  generatedAt: string;
  disclaimer: string;
  parcel: { parcelId: string; address: string; taxDistrict: string | null };
  price: Sourced;
  bedrooms: Sourced;
  zip: string;
  rent: { low: Sourced; mid: Sourced; high: Sourced; howBuilt: string; caveats: string[] };
  tax: {
    high: Sourced;
    low: Sourced | null;
    sellerTaxBeforeExemptions: Sourced | null;
    mills: Sourced;
    ruleIds: string[];
    caveats: string[];
  };
  assumptions: {
    loan: { downPaymentPct: Sourced; annualRate: Sourced; years: Sourced };
    costs: Record<"vacancyPct" | "repairsPct" | "capexPct" | "managementPct" | "closingCostPct" | "annualInsurance", Sourced> & {
      insuranceLabel: "user quote" | "estimate";
    };
    targets: { dscr: Sourced; cashOnCash: Sourced };
  };
  cases: Record<CaseName, { changes: string[]; results: Record<keyof Omit<Metrics, never>, Sourced | null> }>;
  maxOffer: {
    basedOn: "conservative case";
    price: Sourced | null;
    limitedBy: string[];
    reason: string | null;
    method: string;
  };
  caveats: string[];
  sources: Record<string, SourceRef>;
};

export type MemoResult = { ok: true; memo: Memo } | { ok: false; reason: string };

const DISCLAIMER =
  "Estimates from public data and stated assumptions, not legal, tax or investment advice. The numbers come from code, not from a language model.";

/**
 * Where an owner-decision default is written down: src/lib/defaults.ts in the public repo, pinned to one commit so the link
 * keeps showing the file as it was when the values were approved (a branch link would drift as the file changes).
 * Commit 8174ad7 is the main branch on 2026-12-17; the owner's decision dates are in the file itself.
 */
export const DEFAULTS_RECORD_URL = "https://github.com/sjooma/day-one-reality-check/blob/8174ad711caee3012d370c20df319aecbbdff9d6/src/lib/defaults.ts";

const defaultRef = (label: string, s: DefaultSource): SourceRef => {
  if (s.kind === "url") return { label, url: s.url, retrievedAt: s.retrievedOn, kind: "default", note: s.note };
  return { label, url: DEFAULTS_RECORD_URL, retrievedAt: s.date, kind: "default", note: `${s.kind}, ${s.date}. ${s.note} Written down in src/lib/defaults.ts (link).` };
};

export function buildMemo(args: {
  parcel: Parcel;
  price: number;
  bedrooms: number;
  millage: MillageResult | null;
  rent: RentEstimate;
  insuranceQuote?: number | null;
  now?: Date;
}): MemoResult {
  const { parcel, price, bedrooms, millage, rent } = args;
  const now = args.now ?? new Date();
  const stamp = now.toISOString();

  const tax = estimateTax(parcel, price, millage);
  if (tax.high === null || tax.mills === null) return { ok: false, reason: tax.unavailableReason ?? "No tax estimate." };
  const taxForPrice = (p: number) => {
    const t = estimateTax(parcel, p, millage).high;
    if (t === null) throw new Error("Tax estimate unavailable during the price search.");
    return t;
  };

  const sources: Record<string, SourceRef> = {};
  const add = (id: string, ref: SourceRef) => {
    sources[id] = ref;
    return id;
  };
  const S = (value: number, ids: string[], formula?: string): Sourced => ({ value, sources: ids, ...(formula ? { formula } : {}) });

  // Where each input came from
  const userId = add("user", { label: "Entered by the user", url: null, retrievedAt: stamp, kind: "user input" });
  const parcelId = add("county-parcel", { label: "Fulton County Tax Parcels", url: parcel.sourceUrl, retrievedAt: parcel.retrievedAt, kind: "public record" });
  const taxIds = [parcelId];
  if (parcel.valuesSourceUrl) {
    taxIds.push(add("county-values", { label: "Fulton County value history", url: parcel.valuesSourceUrl, retrievedAt: parcel.retrievedAt, kind: "public record" }));
  }
  if (millage) {
    millage.components.forEach((c, i) =>
      taxIds.push(add(`millage-${i}`, { label: `${c.name} rate ${millage.year}: ${c.source.label}`, url: c.source.url, retrievedAt: millage.retrievedOn, kind: "public record" })),
    );
  }
  for (const id of tax.ruleIds) {
    const r = getRule(id as Parameters<typeof getRule>[0]);
    taxIds.push(add(`rule-${id}`, { label: `${r.id}: ${r.citation}`, url: r.sourceUrl, retrievedAt: r.retrievedOn, kind: "public data" }));
  }
  taxIds.push(add("tax-worker", { label: "Day-One Reality Check tax worker", url: null, retrievedAt: stamp, kind: "calculation", note: "High = larger of tax at your price and tax on the seller's current value." }));

  const rentIds = new Map<string, string>();
  for (const fig of [rent.low, rent.mid, rent.high]) {
    for (const s of fig.sources) {
      if (!rentIds.has(s.url)) rentIds.set(s.url, add(`rent-${rentIds.size}`, { label: `${s.name} (${s.dataYear})`, url: s.url, retrievedAt: s.retrievedAt, kind: "public data" }));
    }
  }
  const idsFor = (sourcesList: { url: string }[]) => sourcesList.map((s) => rentIds.get(s.url)!);

  const defId = (key: string, label: string, src: DefaultSource) => add(`default-${key}`, defaultRef(label, src));
  const dLoanDown = defId("downPaymentPct", "Down payment default", D.loan.downPaymentPct.source);
  const dRate = defId("annualRate", "Interest rate default", D.loan.annualRate.source);
  const dYears = defId("years", "Loan term default", D.loan.years.source);
  const dVac = defId("vacancyPct", "Vacancy default", D.vacancyPct.source);
  const dRep = defId("repairsPct", "Repairs default", D.repairsPct.source);
  const dCap = defId("capexPct", "Capex default", D.capexPct.source);
  const dMgmt = defId("managementPct", "Management default", D.managementPct.source);
  const dClose = defId("closingCostPct", "Closing cost default", D.closingCostPct.source);
  const dIns = defId("insuranceEstimate", "Insurance estimate", D.insuranceEstimate.source);
  const dDscr = defId("targetDscr", "DSCR target", D.targetDscr.source);
  const dCoc = defId("targetCashOnCash", "Cash-on-cash target", D.targetCashOnCash.source);
  const dCases = defId("cases", "Case definitions", D.cases.conservativeRateAddPoints.source);
  const calcId = add("calc", { label: "Calculated by Day-One Reality Check", url: null, retrievedAt: stamp, kind: "calculation", note: "Plain TypeScript, unit tested; see src/lib/underwriting/math.ts." });

  const quoted = typeof args.insuranceQuote === "number" && args.insuranceQuote > 0;
  const costs = defaultCosts(args.insuranceQuote);
  const loan = DEFAULT_LOAN;
  const rentRange = { low: rent.low.monthly, mid: rent.mid.monthly };

  // Inputs shared by every calculated number
  const inputIds = [userId, ...taxIds, ...new Set(rentIds.values()), dLoanDown, dRate, dYears, dVac, dRep, dCap, dMgmt, dClose, dIns, dCases];

  const caseNames: CaseName[] = ["base", "conservative", "downside"];
  const cases = {} as Memo["cases"];
  const formulas: Record<string, string> = {
    downPayment: "price x down payment %",
    loanAmount: "price - down payment",
    closingCosts: "price x closing cost %",
    cashInvested: "down payment + closing costs",
    monthlyPayment: "standard amortization: PMT(rate/12, years x 12, loan)",
    yearlyDebtService: "monthly payment x 12",
    grossAnnualRent: "monthly rent x 12",
    vacancyLoss: "gross rent x vacancy %",
    collectedRent: "gross rent - vacancy loss",
    propertyTax: "tax worker high figure",
    insurance: quoted ? "user's insurance quote" : "estimate (see sources)",
    repairs: "collected rent x repairs %",
    capex: "collected rent x capex %",
    management: "collected rent x management %",
    totalOperatingCosts: "tax + insurance + repairs + capex + management",
    noi: "collected rent - total operating costs",
    dscr: "NOI / yearly debt service",
    annualCashFlow: "NOI - yearly debt service",
    cashOnCash: "annual cash flow / (down payment + closing costs)",
    price: "price entered by the user",
    monthlyRent: "rent for this case",
    annualRate: "interest rate for this case",
  };
  for (const name of caseNames) {
    const setup = caseSetup(name, rentRange, loan, costs);
    const m = runCase(setup, price, tax.high);
    const results = {} as Record<string, Sourced | null>;
    for (const [k, v] of Object.entries(m)) {
      results[k] = v === null ? null : S(v, [calcId, ...inputIds], formulas[k]);
    }
    cases[name] = { changes: setup.changes, results: results as Memo["cases"][CaseName]["results"] };
  }

  const targets = DEFAULT_TARGETS;
  const mo = maxOffer({ rent: rentRange, taxForPrice, loan, costs, targets });

  const caveats = [
    "Repairs, capex, management, closing costs and the two targets are owner-approved starting assumptions, not measured facts.",
    "Rent comes from area statistics (HUD and Census), not from this property's actual lease.",
    ...(quoted ? [] : ["Insurance is an estimate, not a quote. Replace it with a real quote."]),
  ];

  return {
    ok: true,
    memo: {
      generatedAt: stamp,
      disclaimer: DISCLAIMER,
      parcel: { parcelId: parcel.parcelId, address: parcel.address, taxDistrict: parcel.taxDistrict },
      price: S(price, [userId]),
      bedrooms: S(bedrooms, [userId]),
      zip: rent.zip,
      rent: {
        low: S(rent.low.monthly, idsFor(rent.low.sources)),
        mid: S(rent.mid.monthly, idsFor(rent.mid.sources)),
        high: S(rent.high.monthly, idsFor(rent.high.sources)),
        howBuilt: rent.howBuilt,
        caveats: rent.caveats,
      },
      tax: {
        high: S(tax.high, taxIds, "larger of tax at your price and tax on the seller's current value"),
        low: tax.low === null ? null : S(tax.low, taxIds),
        sellerTaxBeforeExemptions: tax.sellerTaxBeforeExemptions === null ? null : S(tax.sellerTaxBeforeExemptions, taxIds),
        mills: S(tax.mills, taxIds),
        ruleIds: tax.ruleIds,
        caveats: tax.caveats,
      },
      assumptions: {
        loan: {
          downPaymentPct: S(loan.downPaymentPct, [dLoanDown]),
          annualRate: S(loan.annualRate, [dRate]),
          years: S(loan.years, [dYears]),
        },
        costs: {
          vacancyPct: S(costs.vacancyPct, [dVac]),
          repairsPct: S(costs.repairsPct, [dRep]),
          capexPct: S(costs.capexPct, [dCap]),
          managementPct: S(costs.managementPct, [dMgmt]),
          closingCostPct: S(costs.closingCostPct, [dClose]),
          annualInsurance: S(costs.annualInsurance, [quoted ? userId : dIns]),
          insuranceLabel: costs.insuranceSource,
        },
        targets: { dscr: S(targets.dscr, [dDscr]), cashOnCash: S(targets.cashOnCash, [dCoc]) },
      },
      cases,
      maxOffer: {
        basedOn: "conservative case",
        price: mo.maxPrice === null ? null : S(mo.maxPrice, [calcId, ...inputIds, dDscr, dCoc], "binary search to the nearest $1,000 for the highest price where the conservative case meets both targets"),
        limitedBy: mo.limitedBy,
        reason: mo.reason,
        method: "Binary search, because price changes the tax, the loan and the down payment.",
      },
      caveats,
      sources,
    },
  };
}
