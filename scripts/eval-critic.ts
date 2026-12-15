/**
 * Runs the LLM critic on the 5 planted-error memos (and one clean control). This calls the Anthropic API and costs money,
 * so it is NOT part of `npm test`.
 *
 *   npm run eval:critic
 *
 * Needs ANTHROPIC_API_KEY in .env.local (loaded with `node --env-file`). Exit code 1 if any planted error is missed by BOTH layers.
 * It also reports what the LLM layer caught on its own, because the code checks catch 4 of the 5 before the LLM is asked.
 */
import { codeChecks } from "@/lib/memo/checks";
import { baseMemo, controlWriter, planted } from "@/lib/memo/fixtures/planted";
import { createAnthropicLlm } from "@/lib/memo/llm";
import { sentencesOf } from "@/lib/memo/render";
import { costUsd, usageLine, summarizeUsage, type CallLog } from "@/lib/memo/usage";

async function main() {
  if (!process.env.ANTHROPIC_API_KEY) {
    console.error("ANTHROPIC_API_KEY is not set. Put it in .env.local and run: npm run eval:critic");
    process.exit(2);
  }
  const llm = createAnthropicLlm();
  const calls: CallLog[] = [];
  const started = performance.now();

  const cases = [
    { id: "control (clean memo)", memo: baseMemo, writer: controlWriter, isPlanted: false },
    ...planted.map((p) => ({ id: p.id, memo: p.memo, writer: p.writer, isPlanted: true })),
  ];

  let missed = 0;
  let falseAlarms = 0;
  const rows: string[] = [];
  for (const c of cases) {
    const code = codeChecks(c.writer, c.memo);
    const sentences = sentencesOf(c.writer, c.memo);
    const t0 = performance.now();
    const { output, usage } = await llm.review(c.memo, sentences);
    calls.push({ step: "review", attempt: 1, ...usage, usd: costUsd(usage), ms: Math.round(performance.now() - t0) });
    const byId = new Map(output.sentences.map((s) => [s.id, s]));
    const failedSentences = sentences.filter((s) => byId.get(s.id)?.verdict === "fail");
    const codeCaught = code.length > 0;
    const llmCaught = failedSentences.length > 0;
    const caught = codeCaught || llmCaught;
    if (c.isPlanted && !caught) missed++;
    if (!c.isPlanted && caught) falseAlarms++;
    rows.push(
      `${c.isPlanted ? (caught ? "CAUGHT " : "MISSED ") : caught ? "FALSE ALARM " : "clean ok "} ${c.id}\n` +
        `    code checks: ${codeCaught ? code.map((f) => f.check).join(", ") : "none"}\n` +
        `    LLM critic:  ${llmCaught ? failedSentences.map((s) => `"${s.text}" -> ${byId.get(s.id)?.reason}`).join(" | ") : "no sentence failed"}`,
    );
  }

  console.log(rows.join("\n"));
  console.log(`\nPlanted errors caught: ${planted.length - missed} of ${planted.length}. False alarms on the clean memo: ${falseAlarms}.`);
  console.log(usageLine(summarizeUsage(calls, Math.round(performance.now() - started))));
  process.exit(missed > 0 ? 1 : 0);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(2);
});
