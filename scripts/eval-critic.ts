/**
 * Runs the LLM critic on the 5 planted-error memos (and one clean control). This calls the Anthropic API and costs money,
 * so it is NOT part of `npm test`.
 *
 *   npm run eval:critic
 *
 * Needs ANTHROPIC_API_KEY in .env.local (loaded with `node --env-file`). Exit code 1 if any planted error is missed by BOTH layers,
 * or if the LLM critic fails any sentence of the clean control memo.
 *
 * Scoring is strict: the LLM critic only gets credit for a planted error when it fails the planted sentence itself.
 * Any other sentence it fails on a planted memo is listed as an "extra flag" and is not counted as a catch.
 */
import { mkdirSync, writeFileSync } from "node:fs";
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
    { id: "control (clean memo)", memo: baseMemo, writer: controlWriter, isPlanted: false, codeCheck: null as string | null, plantedText: null as string | null },
    ...planted.map((p) => ({ id: p.id, memo: p.memo, writer: p.writer, isPlanted: true, codeCheck: p.codeCheck, plantedText: p.plantedText })),
  ];

  let missed = 0;
  let falseAlarms = 0;
  let llmOwnCatches = 0;
  const rows: string[] = [];
  for (const c of cases) {
    const code = codeChecks(c.writer, c.memo);
    const sentences = sentencesOf(c.writer, c.memo);
    const t0 = performance.now();
    const { output, usage } = await llm.review(c.memo, sentences);
    calls.push({ step: "review", attempt: 1, ...usage, usd: costUsd(usage), ms: Math.round(performance.now() - t0) });
    const byId = new Map(output.sentences.map((s) => [s.id, s]));
    const failedSentences = sentences.filter((s) => byId.get(s.id)?.verdict === "fail");
    const codeCaught = c.isPlanted && (c.codeCheck ? code.some((f) => f.check === c.codeCheck) : code.length > 0);
    const plantedHits = failedSentences.filter((s) => c.plantedText !== null && s.text.includes(c.plantedText));
    const extra = failedSentences.filter((s) => !plantedHits.includes(s));
    const llmCaught = plantedHits.length > 0;
    if (llmCaught) llmOwnCatches++;
    const caught = codeCaught || llmCaught;
    if (c.isPlanted && !caught) missed++;
    if (!c.isPlanted && failedSentences.length > 0) falseAlarms++;
    const show = (list: typeof failedSentences) => list.map((s) => `"${s.text}" -> ${byId.get(s.id)?.reason}`).join(" | ");
    const label = c.isPlanted ? (caught ? "CAUGHT " : "MISSED ") : failedSentences.length > 0 ? "FALSE ALARM " : "clean ok ";
    rows.push(
      `${label} ${c.id}\n` +
        `    code checks: ${code.length > 0 ? code.map((f) => f.check).join(", ") : "none"}${c.isPlanted ? (c.codeCheck === null ? " (none expected: only the LLM critic can catch this one)" : codeCaught ? " (expected check fired)" : " (expected check did NOT fire)") : ""}\n` +
        (c.isPlanted
          ? `    LLM critic on the planted sentence: ${c.plantedText === null ? "n/a (the error is in the data, not a sentence)" : llmCaught ? show(plantedHits) : "did NOT fail it"}\n` +
            `    LLM critic extra flags (not counted): ${extra.length > 0 ? show(extra) : "none"}`
          : `    LLM critic:  ${failedSentences.length > 0 ? show(failedSentences) : "no sentence failed"}`),
    );
  }

  console.log(rows.join("\n"));
  console.log(`\nPlanted errors caught: ${planted.length - missed} of ${planted.length}. LLM critic failed the planted sentence itself in ${llmOwnCatches} of ${planted.filter((p) => p.plantedText !== null).length} sentence-level cases. False alarms on the clean memo: ${falseAlarms}.`);
  const usage = summarizeUsage(calls, Math.round(performance.now() - started));
  console.log(usageLine(usage));
  // Saved so `npm run eval:report` can put the result in evals/REPORT.md. Written even when the run fails, so a miss is never hidden.
  mkdirSync("evals/results", { recursive: true });
  writeFileSync(
    "evals/results/critic.json",
    `${JSON.stringify({ checkedAt: new Date().toISOString(), caught: planted.length - missed, total: planted.length, falseAlarms, llmOwnCatches, llmSentenceCases: planted.filter((p) => p.plantedText !== null).length, usd: Number(usage.usd.toFixed(4)) }, null, 2)}\n`,
  );
  process.exit(missed > 0 || falseAlarms > 0 ? 1 : 0);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(2);
});
