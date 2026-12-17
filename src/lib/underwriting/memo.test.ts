import { describe, expect, it } from "vitest";
import { lookupMillage } from "@/lib/millage/lookup";
import type { Parcel } from "@/lib/parcel/schema";
import type { RentEstimate } from "@/lib/rent/schema";
import { buildMemo, DEFAULTS_RECORD_URL, type Memo } from "./memo";

const NOW = new Date("2026-12-14T12:00:00Z");
const src = (name: string, url: string) => ({ name, url, dataYear: "FY2027", retrievedAt: NOW.toISOString() });
const HUD = src("HUD Small Area Fair Market Rent", "https://www.huduser.gov/hudapi/public/fmr/data/METRO12060M12060");
const CENSUS = src("Census ACS median gross rent (table B25031)", "https://api.census.gov/data/2024/acs/acs5?get=NAME,B25031_005E,B25031_005M&for=zip%20code%20tabulation%20area:30318");

const parcel = {
  parcelId: "14 001700030389",
  taxYear: 2026,
  address: "836 PONCE DE LEON TER NE",
  owner: null,
  taxDistrict: "05",
  assessedValue: 245920,
  appraisedValue: 614800,
  livingUnits: 1,
  propertyClass: "R3",
  landUseCode: "101",
  exemptionCode: null,
  landAcres: 0.2,
  valueTaxYear: 2026,
  valueHistory: [],
  valuesSourceUrl: "https://gismaps.fultoncountyga.gov/arcgispub2/rest/services/PropertyMapViewer/GlobalSearch/MapServer/2",
  sourceUrl: "https://gismaps.fultoncountyga.gov/arcgispub/rest/services/OpenData/Tax_Parcels/MapServer/0",
  retrievedAt: NOW.toISOString(),
} as Parcel;

const rent = (low: number, mid: number, high: number): RentEstimate => ({
  low: { monthly: low, sources: [CENSUS] },
  mid: { monthly: mid, sources: [HUD, CENSUS] },
  high: { monthly: high, sources: [HUD] },
  zip: "30318",
  zipMethod: "user-typed",
  bedrooms: 3,
  howBuilt: "test",
  caveats: [],
  hudRent: mid,
  censusMedianGrossRent: mid,
  censusMarginOfError: 100,
});

function build(extra: Partial<Parameters<typeof buildMemo>[0]> = {}): Memo {
  const r = buildMemo({ parcel, price: 450000, bedrooms: 3, millage: lookupMillage("05"), rent: rent(2000, 2400, 2800), now: NOW, ...extra });
  if (!r.ok) throw new Error(r.reason);
  return r.memo;
}

/** Finds every number in the JSON and reports any that is not inside a { value, sources } wrapper. */
function bareNumbers(node: unknown, path: string, out: string[]) {
  if (typeof node === "number") out.push(path);
  else if (Array.isArray(node)) node.forEach((n, i) => bareNumbers(n, `${path}[${i}]`, out));
  else if (node && typeof node === "object") {
    const o = node as Record<string, unknown>;
    if (typeof o.value === "number" && Array.isArray(o.sources)) return;
    for (const [k, v] of Object.entries(o)) bareNumbers(v, `${path}.${k}`, out);
  }
}
function sourcedNumbers(node: unknown, out: { path: string; sources: string[] }[], path = "memo") {
  if (Array.isArray(node)) node.forEach((n, i) => sourcedNumbers(n, out, `${path}[${i}]`));
  else if (node && typeof node === "object") {
    const o = node as Record<string, unknown>;
    if (typeof o.value === "number" && Array.isArray(o.sources)) out.push({ path, sources: o.sources as string[] });
    else for (const [k, v] of Object.entries(o)) sourcedNumbers(v, out, `${path}.${k}`);
  }
}

describe("memo: every number carries a source", () => {
  const memo = build();
  it("has no number outside a { value, sources } wrapper", () => {
    const bare: string[] = [];
    bareNumbers({ ...memo, sources: undefined }, "memo", bare);
    expect(bare).toEqual([]);
  });
  it("every source id points at a listed source, and every listed source has a label", () => {
    const list: { path: string; sources: string[] }[] = [];
    sourcedNumbers({ ...memo, sources: undefined }, list);
    expect(list.length).toBeGreaterThan(60);
    for (const { path, sources } of list) {
      expect(sources.length, path).toBeGreaterThan(0);
      for (const id of sources) expect(memo.sources[id], `${path} -> ${id}`).toBeDefined();
    }
    for (const s of Object.values(memo.sources)) expect(s.label).toBeTruthy();
  });
  it("public data sources have an https URL and a retrieval date", () => {
    for (const [id, s] of Object.entries(memo.sources)) {
      if (s.kind === "public record" || s.kind === "public data") {
        expect(s.url, id).toMatch(/^https:\/\//);
        expect(s.retrievedAt, id).toBeTruthy();
      }
    }
  });
  it("never includes an API key", () => {
    expect(JSON.stringify(memo)).not.toMatch(/key=/i);
  });
  it("every default has a retrieval date and a web page: its own, or the written decision in the public repo", () => {
    const defaults = Object.entries(memo.sources).filter(([id]) => id.startsWith("default-"));
    expect(defaults.length).toBeGreaterThan(10);
    for (const [id, s] of defaults) {
      expect(s.retrievedAt, id).toBeTruthy();
      expect(s.url, id).toMatch(/^https:\/\//);
    }
    expect(memo.sources["default-annualRate"].url).toBe(DEFAULTS_RECORD_URL);
    expect(DEFAULTS_RECORD_URL).toMatch(/\/blob\/[0-9a-f]{40}\/src\/lib\/defaults\.ts$/);
  });
  it("the price the user typed keeps no web page", () => {
    expect(memo.sources.user.url).toBeNull();
  });
});

describe("memo: content", () => {
  const memo = build();
  it("uses the tax worker's HIGH figure for every case", () => {
    const high = memo.tax.high.value;
    for (const name of ["base", "conservative", "downside"] as const) {
      expect(memo.cases[name].results.propertyTax!.value).toBeCloseTo(high, 2);
    }
    // The county values this home at $614,800 (assessed $245,920), above the $450,000 price, so HIGH is the tax on the
    // seller's value: 245,920 x 40.909 mills / 1000 = $10,060.34 (tax at the price would be only $7,363.62).
    expect(high).toBeCloseTo(10060.34, 2);
  });
  it("uses tax at the price when the price is above the county's value", () => {
    // 40% x $700,000 x 40.909 / 1000 = $11,454.52, above the seller's $10,060.34
    expect(build({ price: 700000 }).tax.high.value).toBeCloseTo(11454.52, 2);
  });
  it("base uses mid rent, conservative low rent, downside low rent minus 10%", () => {
    expect(memo.cases.base.results.monthlyRent!.value).toBe(2400);
    expect(memo.cases.conservative.results.monthlyRent!.value).toBe(2000);
    expect(memo.cases.downside.results.monthlyRent!.value).toBe(1800);
    expect(memo.cases.base.changes).toEqual([]);
    expect(memo.cases.downside.changes).toHaveLength(4);
  });
  it("conservative rate is 8.0% and downside 8.5%", () => {
    expect(memo.cases.conservative.results.annualRate!.value).toBeCloseTo(0.08, 10);
    expect(memo.cases.downside.results.annualRate!.value).toBeCloseTo(0.085, 10);
  });
  it("labels insurance an estimate, or a user quote when given", () => {
    expect(memo.assumptions.costs.insuranceLabel).toBe("estimate");
    const q = build({ insuranceQuote: 2100 });
    expect(q.assumptions.costs.insuranceLabel).toBe("user quote");
    expect(q.assumptions.costs.annualInsurance.value).toBe(2100);
  });
  it("max offer is based on the conservative case and is a whole $1,000", () => {
    expect(memo.maxOffer.basedOn).toBe("conservative case");
    if (memo.maxOffer.price) expect(memo.maxOffer.price.value % 1000).toBe(0);
    else expect(memo.maxOffer.reason).toBeTruthy();
  });
  it("fails clearly when the tax rate is unknown", () => {
    const r = buildMemo({ parcel: { ...parcel, taxDistrict: "99" } as Parcel, price: 450000, bedrooms: 3, millage: null, rent: rent(2000, 2400, 2800), now: NOW });
    expect(r.ok).toBe(false);
  });
});
