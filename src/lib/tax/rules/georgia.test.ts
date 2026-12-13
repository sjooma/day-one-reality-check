import { describe, expect, it } from "vitest";
import { ASSESSMENT_RATIO, GEORGIA_RULES, getRule, ruleList, ruleNumber, type TaxRule } from "./georgia";

const rules: readonly TaxRule[] = GEORGIA_RULES;

describe("every rule is cited", () => {
  it("has at least the required rules", () => {
    const ids = rules.map((r) => r.id);
    for (const id of ["GA-ASSESS-40", "GA-SALE-CAP", "GA-JAN1", "GA-HOMESTEAD", "FULTON-BILL-SCOPE"]) {
      expect(ids).toContain(id);
    }
  });

  it("has unique ids", () => {
    expect(new Set(rules.map((r) => r.id)).size).toBe(rules.length);
  });

  for (const rule of rules) {
    describe(rule.id, () => {
      it("has a source URL (https)", () => {
        expect(rule.sourceUrl, `${rule.id} has no sourceUrl`).toBeTruthy();
        expect(new URL(rule.sourceUrl).protocol).toBe("https:");
      });
      it("has every supporting link as a labelled https URL", () => {
        for (const link of rule.alsoSupportedBy ?? []) {
          expect(link.label).toBeTruthy();
          expect(new URL(link.url).protocol).toBe("https:");
        }
      });
      it("has a statement, a citation and a real retrieved-on date", () => {
        expect(rule.statement.length).toBeGreaterThan(20);
        expect(rule.citation).toBeTruthy();
        expect(rule.retrievedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(Number.isNaN(Date.parse(rule.retrievedOn))).toBe(false);
      });
      it("explains itself if it is not plainly verified", () => {
        if (rule.status !== "verified") expect(rule.verificationNote, `${rule.id} needs a note`).toBeTruthy();
      });
    });
  }
});

describe("rule values", () => {
  it("reads the 40% assessment ratio from the rules file", () => {
    expect(getRule("GA-ASSESS-40").value).toBe(0.4);
    expect(ASSESSMENT_RATIO).toBe(0.4);
    expect(ruleNumber("GA-ASSESS-40")).toBe(0.4);
  });

  it("throws if a rule has no numeric or list value", () => {
    expect(() => ruleNumber("GA-JAN1")).toThrow();
    expect(() => ruleList("GA-JAN1")).toThrow();
  });

  it("lists the tax districts whose city tax is on the Fulton County bill", () => {
    expect([...ruleList("FULTON-BILL-SCOPE")].sort()).toEqual(["05", "35", "40", "50", "55", "57", "59", "65"]);
  });
});

describe("repealed and unverified rules", () => {
  it("keeps the repealed sale cap flagged so it can't be mistaken for current law", () => {
    const cap = getRule("GA-SALE-CAP");
    expect(cap.status).toBe("repealed");
    expect(cap.statement).toMatch(/REPEALED/);
  });
  it("has no unverified rules in the file", () => {
    expect(rules.filter((r) => r.status === "unverified")).toEqual([]);
  });
});
