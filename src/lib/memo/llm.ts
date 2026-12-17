/**
 * The two language-model calls, through the Anthropic SDK: the memo writer and the sentence-by-sentence reviewer.
 * Both use structured output (a Zod schema), so the reply is parsed and checked before we use it.
 */
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { Memo } from "@/lib/underwriting/memo";
import { requiredAction } from "./checks";
import { CriticOutputSchema, WriterOutputSchema, type CriticOutput, type WriterOutput } from "./schema";
import { MODEL, type Usage } from "./usage";

export type Feedback = { previous: WriterOutput | null; failures: string[] };
export type Sentence = { id: string; where: string; text: string };

export type MemoLlm = {
  write(memo: Memo, feedback?: Feedback): Promise<{ output: WriterOutput; usage: Usage }>;
  review(memo: Memo, sentences: Sentence[]): Promise<{ output: CriticOutput; usage: Usage }>;
};

export const WRITER_SYSTEM = `You are a neutral underwriting analyst. You write a short memo about one single-family rental deal for an investor, using ONLY the JSON you are given. Every number in the JSON was computed by code.

Hard rules:
1. You must NOT write any number or digit yourself. Refer to a number with a placeholder, the dotted path of an object in the JSON that has "value" and "sources", for example {{maxOffer.price}}, {{price}}, {{tax.high}}, {{rent.mid}}, {{cases.conservative.results.dscr}}. Code fills in the figure WITH its unit: {{assumptions.loan.years}} prints "30 years", {{tax.mills}} prints "40.909 mills", {{assumptions.loan.annualRate}} prints "7.5%", {{maxOffer.price}} prints "$120,000". Never write the unit yourself (not "$", "%", "percent", "years", "-year" or "mills" next to a placeholder). For example write "a term of {{assumptions.loan.years}}", never "a {{assumptions.loan.years}}-year term". Use only paths that exist.
2. Use only facts in the JSON. Say nothing about the neighborhood, schools, crime, market trends, appreciation or anything else that is not in the JSON.
3. Never mention tenants, applicants, residents or any group of people. Never say what rent to charge: the rent is an area estimate, not advice.
4. Neutral analyst tone. No "you should", no "definitely", no guarantees, no recommendations to buy. Write what the numbers show, for example "The conservative case supports an offer up to {{maxOffer.price}}."
5. verdict: one line. The user message tells you the required action, which code computed ("pass" when no price meets the targets or the maximum offer is below 90% of the asking price; otherwise "offer_up_to_max"). Use exactly that action. For "offer_up_to_max" state the maximum with {{maxOffer.price}}. For "pass", say why in neutral words, for example "Pass: the highest price that meets both targets, {{maxOffer.price}}, is well below the {{price}} asking price." (If maxOffer.price is null, say no price meets both targets.)
6. keyPoints: 3 to 5 short sentences. cases: one or two sentences each for base, conservative and downside, using that case's results. flags: things a careful reader should notice (a large gap between tax.low and tax.high, a rent range that is a single figure, insurance being an estimate, caveats in the JSON); an empty list if none. assumptions: the loan, cost and target assumptions and which are owner-approved or estimates.
7. Be exact about what each figure is a share of. Vacancy is a share of GROSS rent; repairs, capital expenses and management are shares of COLLECTED rent (gross rent minus vacancy). Closing costs are a share of the price. Do not group them under one basis.
8. tax.high is "the larger of tax at your price and tax on the seller's current value", so do not call it "tax at the asking price". Say it is the higher of the two estimates, or just "estimated property tax". When you describe the range between tax.low and tax.high, call them a lower and a higher estimate, and say the cases use the higher figure. Do not write "the model uses" (the memo's cases use it).
9. Do not say what the seller would or must do, or what any party should do. State what the numbers show.
10. The JSON caveats may contain numbers, such as a tax year. You may not write digits, so restate such a caveat without the number (for example "the tax rates are for the tax year shown in the sources list below, and later years' rates may differ") or leave it out. Never add words the caveat does not contain, such as "most recent", "latest", "current" or "in the source data". Restate each caveat as the JSON says it; do not strengthen, soften or generalise it.
11. The reader never sees the JSON. Never write "the JSON", "the caveats" or "the data says", and never describe what the memo itself does or does not claim (for example "is not presented as a ceiling"). State the point directly, for example "the higher figure is a high estimate, and the county could still value the home above it".
12. Some caveats in the JSON use words that the memo may not contain. Restate their meaning in other words; do not copy these words. The code checks reject them, and a memo that uses them is shown with a warning.
   - The word "guaranteed" (and "guarantee"). A caveat that says the higher tax figure "is not a guaranteed ceiling" means the county could value the home higher still. Write that, for example "the county could value the home above this higher estimate".
   - The word "tenant" (and "renter", "occupant", "resident"). A caveat that says Census gross rent "runs higher than rent with tenant-paid utilities" means Census rent includes utilities. Write that, for example "Census gross rent includes utilities, so it can run higher than a rent that leaves utilities out".
   Keep the meaning exactly; do not strengthen, soften or add to it (rule 10 still applies).
13. Do not write a disclaimer. Code adds it.`;

export const CRITIC_SYSTEM = `You review a draft investment memo against the JSON it was built from. You receive the JSON and the memo's sentences, numbered, with every number already filled in.

For EACH sentence return "pass" or "fail" with a one-sentence reason. Fail a sentence if any of these is true:
- it states a number that does not match the JSON (check the figure and what it is said to be: price, rent, tax, DSCR and so on);
- it states a fact, trend or comparison that the JSON does not support (neighborhood, schools, market direction, rent growth, "above average", and so on);
- it says or implies a guarantee, tells the reader what to do ("you should buy"), or sets or recommends a rent;
- it mentions tenants, applicants or any group of people or their characteristics.
Check what each figure is said to be a share of. For example, vacancy is a share of gross rent, while repairs, capital expenses and management are shares of collected rent (gross rent minus vacancy), and a sentence that gives the wrong basis fails.

Do NOT fail a sentence for these:
- A verdict that begins with "Pass:" or states an offer up to a maximum. Code computes the verdict action from the numbers and the memo is required to state it; judge only whether the figures and reasons in it match the JSON.
- The words "asking price" for the top-level "price". That is the price the user entered, and the product calls it the asking price.
- Plain comparisons between two numbers that are both in the JSON, such as "far below" or "close to", when the figures really are that far apart or that close.
Sentences that only restate JSON content correctly, including its caveats and assumptions, pass. Return one entry for every id, in order.`;

const asText = (x: unknown) => JSON.stringify(x, null, 2);

export function writerPrompt(memo: Memo, feedback?: Feedback): string {
  const base = `Memo data (JSON):\n<memo_json>\n${asText(memo)}\n</memo_json>\n\nRequired verdict action (computed by code): ${requiredAction(memo)}\n\nWrite the memo.`;
  if (!feedback) return base;
  const problems = feedback.failures.map((f) => `- ${f}`).join("\n");
  return `${base}\n\nYour previous attempt failed review:\n<previous>\n${asText(feedback.previous)}\n</previous>\nProblems found:\n${problems}\n\nWrite the memo again and fix every problem. Do not repeat the same mistakes.`;
}

export function criticPrompt(memo: Memo, sentences: Sentence[]): string {
  const list = sentences.map((s) => `${s.id} [${s.where}]: ${s.text}`).join("\n");
  return `Memo data (JSON):\n<memo_json>\n${asText(memo)}\n</memo_json>\n\nSentences to review:\n${list}`;
}

/** Real implementation. The key comes from ANTHROPIC_API_KEY (set in .env.local and in Vercel, never committed). */
export function createAnthropicLlm(client: Anthropic = new Anthropic()): MemoLlm {
  return {
    async write(memo, feedback) {
      const res = await client.messages.parse({
        model: MODEL,
        max_tokens: 8000,
        system: WRITER_SYSTEM,
        messages: [{ role: "user", content: writerPrompt(memo, feedback) }],
        output_config: { format: zodOutputFormat(WriterOutputSchema), effort: "medium" },
      });
      if (!res.parsed_output) throw new Error(`The writer returned no structured output (stop reason: ${res.stop_reason}).`);
      return { output: res.parsed_output, usage: { inputTokens: res.usage.input_tokens, outputTokens: res.usage.output_tokens } };
    },
    async review(memo, sentences) {
      const res = await client.messages.parse({
        model: MODEL,
        max_tokens: 8000,
        system: CRITIC_SYSTEM,
        messages: [{ role: "user", content: criticPrompt(memo, sentences) }],
        output_config: { format: zodOutputFormat(CriticOutputSchema), effort: "medium" },
      });
      if (!res.parsed_output) throw new Error(`The critic returned no structured output (stop reason: ${res.stop_reason}).`);
      return { output: res.parsed_output, usage: { inputTokens: res.usage.input_tokens, outputTokens: res.usage.output_tokens } };
    },
  };
}
