import { describe, expect, it } from "vitest";
import { checkEnding, codeChecks, MIN_OFFER_SHARE_OF_ASKING, requiredAction } from "./checks";
import { fillPlaceholders, flattenFacts, formatFact } from "./facts";
import { examples } from "./fixtures/examples";
import { baseMemo, controlWriter, planted } from "./fixtures/planted";
import { WRITER_SYSTEM, type MemoLlm } from "./llm";
import { generateMemo } from "./pipeline";
import { renderMarkdown, sentencesOf } from "./render";
import type { CriticOutput, WriterOutput } from "./schema";
import { costUsd } from "./usage";

const silent = { log: () => {} };
const usage = { inputTokens: 1000, outputTokens: 500 };
const allPass = (ids: string[]): CriticOutput => ({ sentences: ids.map((id) => ({ id, verdict: "pass", reason: "supported" })) });

describe("facts and formatting", () => {
  it("finds every sourced number by its dotted path", () => {
    const facts = flattenFacts(baseMemo);
    expect(facts.get("maxOffer.price")?.value).toBe(120000);
    expect(facts.get("cases.base.results.dscr")?.value).toBe(0.36);
    expect(facts.has("zip")).toBe(false);
  });
  it("formats money, percent, ratio, mills and years from the path", () => {
    expect(formatFact("maxOffer.price", 120000)).toBe("$120,000");
    expect(formatFact("cases.base.results.annualCashFlow", -19471.08)).toBe("-$19,471");
    expect(formatFact("assumptions.loan.annualRate", 0.075)).toBe("7.5%");
    expect(formatFact("cases.downside.results.annualRate", 0.08499999999999999)).toBe("8.5%");
    expect(formatFact("cases.base.results.cashOnCash", -0.1881)).toBe("-18.81%");
    expect(formatFact("cases.base.results.dscr", 0.36)).toBe("0.36x");
    expect(formatFact("tax.mills", 40.909)).toBe("40.909 mills");
    expect(formatFact("assumptions.loan.years", 30)).toBe("30 years");
  });
  it("fills placeholders and marks unknown ones", () => {
    const facts = flattenFacts(baseMemo);
    expect(fillPlaceholders("Max {{maxOffer.price}} and {{nope}}", facts)).toBe("Max $120,000 and [unknown figure]");
  });
});

describe("code checks (critic layer a)", () => {
  it("passes the clean control memo", () => {
    expect(codeChecks(controlWriter, baseMemo)).toEqual([]);
  });
  for (const e of examples) {
    it(`passes on the example memo: ${e.id}`, () => {
      expect(codeChecks(e.writer, e.memo)).toEqual([]);
    });
  }
  for (const p of planted.filter((x) => x.codeCheck !== null)) {
    it(`catches planted error: ${p.id}`, () => {
      const checks = codeChecks(p.writer, p.memo).map((f) => f.check);
      expect(checks).toContain(p.codeCheck);
    });
  }
  it("cannot catch the unsupported claim (that is the LLM critic's job)", () => {
    const p = planted.find((x) => x.id === "unsupported-claim")!;
    expect(codeChecks(p.writer, p.memo)).toEqual([]);
  });
  it("rejects the caveat words 'guaranteed' and 'tenant-paid', and accepts the rewordings the writer is told to use", () => {
    const f = (text: string) => codeChecks({ ...controlWriter, flags: [text] }, baseMemo).filter((x) => x.check === "guarantee-or-advice" || x.check === "protected-class");
    expect(f("The higher figure is not a guaranteed ceiling.")).toHaveLength(1);
    expect(f("Census gross rent runs higher than rent with tenant-paid utilities.")).toHaveLength(1);
    expect(f("The county could value the home above this higher estimate.")).toEqual([]);
    expect(f("Census gross rent includes utilities, so it can run higher than a rent that leaves utilities out.")).toEqual([]);
  });
  it("tells the writer to reword those caveat words, and its own example does not use them", () => {
    expect(WRITER_SYSTEM).toMatch(/Restate their meaning in other words/);
    const example = WRITER_SYSTEM.match(/for example "(the higher figure is a high estimate[^"]*)"/)?.[1] ?? "";
    expect(example).not.toBe("");
    expect(codeChecks({ ...controlWriter, flags: [example] }, baseMemo).filter((x) => x.check === "guarantee-or-advice")).toEqual([]);
  });
  it("rejects text that talks about the JSON or its caveats, which the reader never sees", () => {
    const f = (text: string) => codeChecks({ ...controlWriter, flags: [text] }, baseMemo).filter((x) => x.check === "internal-term");
    expect(f("The tax rates are for the tax year given in the JSON caveats.")).toHaveLength(1);
    expect(f("According to the caveats, rates may differ.")).toHaveLength(1);
    expect(f("The tax caveats say the county could value it higher.")).toEqual([]);
    expect(f("The tax rates are for the tax year shown in the sources list below, and later years' rates may differ.")).toEqual([]);
  });
  describe("doubled units", () => {
    const flagged = (text: string) => codeChecks({ ...controlWriter, flags: [text] }, baseMemo).filter((f) => f.check === "doubled-unit");
    it("catches a unit written twice after a placeholder", () => {
      expect(flagged("The term is {{assumptions.loan.years}} years.")).toHaveLength(1);
      expect(flagged("It is a {{assumptions.loan.years}}-year term.")).toHaveLength(1);
      expect(flagged("The rate is {{tax.mills}} mills.")).toHaveLength(1);
      expect(flagged("The rate is {{assumptions.loan.annualRate}} percent.")).toHaveLength(1);
      expect(flagged("The rate is {{assumptions.loan.annualRate}}%.")).toHaveLength(1);
      expect(flagged("The coverage is {{cases.base.results.dscr}}x.")).toHaveLength(1);
      expect(flagged("Insurance is {{assumptions.costs.annualInsurance}} dollars.")).toHaveLength(1);
    });
    it("catches a currency sign written before a placeholder", () => {
      expect(flagged("The maximum is ${{maxOffer.price}}.")).toHaveLength(1);
    });
    it("does not flag a placeholder written alone or followed by ordinary words", () => {
      expect(flagged("The term is {{assumptions.loan.years}}.")).toEqual([]);
      expect(flagged("Insurance of {{assumptions.costs.annualInsurance}} a year is an estimate.")).toEqual([]);
      expect(flagged("A term of {{assumptions.loan.years}} at {{assumptions.loan.annualRate}} a year.")).toEqual([]);
    });
    it("reports where the problem is so the writer can fix it on retry", () => {
      const f = codeChecks({ ...controlWriter, assumptions: ["The term is {{assumptions.loan.years}} years."] }, baseMemo).find((x) => x.check === "doubled-unit")!;
      expect(f.where).toBe("assumptions[0]");
      expect(f.detail).toContain("years");
    });
  });
  it("rejects a placeholder that is not in the JSON", () => {
    const w: WriterOutput = { ...controlWriter, flags: ["The premium is {{rent.premium}}."] };
    expect(codeChecks(w, baseMemo).map((f) => f.check)).toContain("placeholder-unknown");
  });
  it("rejects a source id that is missing from the sources list", () => {
    const memo = { ...baseMemo, rent: { ...baseMemo.rent, mid: { value: 2560, sources: ["ghost"] } } };
    expect(codeChecks(controlWriter, memo).map((f) => f.check)).toContain("number-source");
  });
  it("rejects rent-setting advice", () => {
    const w: WriterOutput = { ...controlWriter, flags: ["The owner should raise the rent to cover the gap."] };
    expect(codeChecks(w, baseMemo).map((f) => f.check)).toContain("rent-advice");
  });
  it("rejects a guarantee", () => {
    const w: WriterOutput = { ...controlWriter, flags: ["Returns are guaranteed at this price."] };
    expect(codeChecks(w, baseMemo).map((f) => f.check)).toContain("guarantee-or-advice");
  });
  it("does not flag ordinary words such as single-family or rental", () => {
    const w: WriterOutput = { ...controlWriter, flags: ["This single-family rental depends on an area rent estimate."] };
    expect(codeChecks(w, baseMemo)).toEqual([]);
  });
  it("requires a pass verdict when no price meets the targets", () => {
    const memo = { ...baseMemo, maxOffer: { ...baseMemo.maxOffer, price: null } };
    const offer: WriterOutput = { ...controlWriter, verdict: { action: "offer_up_to_max", text: "The numbers support an offer." } };
    expect(codeChecks(offer, memo).map((f) => f.check)).toContain("verdict-consistency");
    const pass: WriterOutput = { ...controlWriter, verdict: { action: "pass", text: "Pass: no price meets both targets in the conservative case." } };
    expect(codeChecks(pass, memo).filter((f) => f.check === "verdict-consistency")).toEqual([]);
  });
  it("requires pass when the maximum offer is below 90% of the asking price", () => {
    expect(requiredAction(baseMemo)).toBe("pass"); // 120,000 vs 450,000
    const w: WriterOutput = { ...controlWriter, verdict: { action: "offer_up_to_max", text: "An offer up to {{maxOffer.price}} is supported." } };
    expect(codeChecks(w, baseMemo).map((f) => f.check)).toContain("verdict-consistency");
  });
  it("draws the 90% line exactly: 90% offers, just under passes", () => {
    const at = (price: number) => ({ ...baseMemo, price: { ...baseMemo.price, value: price } });
    expect(requiredAction(at(133333))).toBe("offer_up_to_max"); // 120,000 is 90.0002% of 133,333
    expect(requiredAction(at(133334))).toBe("pass"); // 89.9996%
    expect(MIN_OFFER_SHARE_OF_ASKING).toBe(0.9);
  });
  it("requires an offer verdict, stating the maximum, when the maximum is within 90% of asking", () => {
    const memo = { ...baseMemo, price: { ...baseMemo.price, value: 125000 } };
    const wrong: WriterOutput = { ...controlWriter, verdict: { action: "pass", text: "Pass." } };
    expect(codeChecks(wrong, memo).map((f) => f.check)).toContain("verdict-consistency");
    const noMax: WriterOutput = { ...controlWriter, verdict: { action: "offer_up_to_max", text: "The numbers support an offer." } };
    expect(codeChecks(noMax, memo).map((f) => f.check)).toContain("verdict-consistency");
    const ok: WriterOutput = { ...controlWriter, verdict: { action: "offer_up_to_max", text: "The conservative case supports an offer up to {{maxOffer.price}}, close to the {{price}} asking price." } };
    expect(codeChecks(ok, memo).filter((f) => f.check === "verdict-consistency")).toEqual([]);
  });
  it("requires 3 to 5 key points", () => {
    const w: WriterOutput = { ...controlWriter, keyPoints: controlWriter.keyPoints.slice(0, 2) };
    expect(codeChecks(w, baseMemo).map((f) => f.check)).toContain("shape");
  });
  it("checks that the memo ends with the disclaimer", () => {
    expect(checkEnding("text\nThis memo is not legal, tax or financial advice.")).toEqual([]);
    expect(checkEnding("text only")[0].check).toBe("disclaimer");
  });
});

describe("rendering", () => {
  it("shows filled numbers, a sources list with URLs and dates, and ends with the disclaimer", () => {
    const md = renderMarkdown(controlWriter, baseMemo, []);
    expect(md).toContain("$120,000");
    expect(md).not.toMatch(/\{\{/);
    expect(md).toMatch(/## Sources/);
    expect(md).toMatch(/https:\/\/gismaps\.fultoncountyga\.gov/);
    expect(md).toMatch(/retrieved 2026-12-11/);
    expect(md.trimEnd().endsWith("This memo is not legal, tax or financial advice.")).toBe(true);
  });
  it("puts a visible warning listing the failures at the top", () => {
    const md = renderMarkdown(controlWriter, baseMemo, [{ check: "x", where: "verdict", detail: "bad thing" }]);
    expect(md).toMatch(/Warning: this memo did not pass review/);
    expect(md).toMatch(/verdict: bad thing/);
  });
  it("numbers the sentences with figures filled in", () => {
    const s = sentencesOf(controlWriter, baseMemo);
    expect(s[0].id).toBe("s1");
    expect(s[0].text).toContain("$120,000");
    expect(s.every((x) => !x.text.includes("{{"))).toBe(true);
  });
});

describe("pipeline: retries and warning", () => {
  const llm = (writers: (WriterOutput | Error)[], critic: (ids: string[]) => CriticOutput = allPass) => {
    let w = 0;
    const calls = { write: 0, review: 0, feedback: [] as (string[] | undefined)[] };
    const impl: MemoLlm = {
      async write(_memo, feedback) {
        calls.write++;
        calls.feedback.push(feedback?.failures);
        const next = writers[Math.min(w++, writers.length - 1)];
        if (next instanceof Error) throw next;
        return { output: next, usage };
      },
      async review(_memo, sentences) {
        calls.review++;
        return { output: critic(sentences.map((s) => s.id)), usage };
      },
    };
    return { impl, calls };
  };
  const bad = planted.find((p) => p.id === "tenant-demographics")!.writer;

  it("passes first time when the memo is clean, and logs tokens, dollars and time", async () => {
    const { impl, calls } = llm([controlWriter]);
    const lines: string[] = [];
    let t = 0;
    const run = await generateMemo(baseMemo, impl, { log: (l) => lines.push(l), now: () => (t += 100) });
    expect(run.passed).toBe(true);
    expect(run.attempts).toBe(1);
    expect(calls).toMatchObject({ write: 1, review: 1 });
    expect(run.usage.inputTokens).toBe(2000);
    expect(run.usage.outputTokens).toBe(1000);
    expect(run.usage.usd).toBeCloseTo(2 * costUsd(usage), 10);
    expect(run.usage.totalMs).toBeGreaterThan(0);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/2 model calls, 2000 input tokens, 1000 output tokens, \$0\.0140/);
  });
  it("sends the failure reasons back to the writer and succeeds on the retry", async () => {
    const { impl, calls } = llm([bad, controlWriter]);
    const run = await generateMemo(baseMemo, impl, silent);
    expect(run.passed).toBe(true);
    expect(run.attempts).toBe(2);
    expect(calls.write).toBe(2);
    expect(calls.review).toBe(1); // the LLM review is skipped when code checks already failed
    expect(calls.feedback[1]?.join(" ")).toMatch(/protected-class|Tenant, applicant/);
  });
  it("retries at most 2 times, then returns the memo with a visible warning", async () => {
    const { impl, calls } = llm([bad]);
    const run = await generateMemo(baseMemo, impl, silent);
    expect(calls.write).toBe(3);
    expect(run.passed).toBe(false);
    expect(run.failures.length).toBeGreaterThan(0);
    expect(run.markdown).toMatch(/Warning: this memo did not pass review/);
    expect(run.markdown).toMatch(/Tenant, applicant and protected-class/);
    expect(run.markdown.trimEnd().endsWith("This memo is not legal, tax or financial advice.")).toBe(true);
  });
  it("treats an LLM sentence failure as a failure and retries", async () => {
    let n = 0;
    const { impl, calls } = llm([controlWriter], (ids) => ({
      sentences: ids.map((id) => (n++ === 1 ? { id, verdict: "fail" as const, reason: "not in the JSON" } : { id, verdict: "pass" as const, reason: "ok" })),
    }));
    const run = await generateMemo(baseMemo, impl, silent);
    expect(calls.write).toBe(2);
    expect(run.passed).toBe(true);
    expect(calls.feedback[1]?.join(" ")).toMatch(/not in the JSON/);
  });
  it("counts a writer crash as a failed attempt and keeps going", async () => {
    const { impl } = llm([new Error("bad json"), controlWriter]);
    const run = await generateMemo(baseMemo, impl, silent);
    expect(run.passed).toBe(true);
    expect(run.attempts).toBe(2);
  });
  it("shows a warning and no memo text when the writer never produces usable output", async () => {
    const { impl } = llm([new Error("down")]);
    const run = await generateMemo(baseMemo, impl, silent);
    expect(run.passed).toBe(false);
    expect(run.writer).toBeNull();
    expect(run.markdown).toMatch(/No memo text could be produced/);
  });
});

describe("cost", () => {
  it("prices Sonnet 5.5 at $2 in and $10 out per million tokens", () => {
    expect(costUsd({ inputTokens: 1_000_000, outputTokens: 1_000_000 })).toBe(12);
    expect(costUsd({ inputTokens: 10_000, outputTokens: 2_000 })).toBeCloseTo(0.04, 10);
  });
});
