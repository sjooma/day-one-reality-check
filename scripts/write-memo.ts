/**
 * Writes a memo with the language model and prints it as markdown, with tokens, cost and time.
 *
 *   npm run write-memo -- path/to/memo.json     # JSON saved from /api/memo
 *
 * Needs ANTHROPIC_API_KEY in .env.local. Calls the Anthropic API, so it costs money.
 */
import { readFileSync } from "node:fs";
import { createAnthropicLlm } from "@/lib/memo/llm";
import { generateMemo } from "@/lib/memo/pipeline";
import type { Memo } from "@/lib/underwriting/memo";

async function main() {
  const path = process.argv[2];
  if (!path) {
    console.error("Usage: npm run write-memo -- path/to/memo.json");
    process.exit(2);
  }
  if (!process.env.ANTHROPIC_API_KEY) {
    console.error("ANTHROPIC_API_KEY is not set. Put it in .env.local first.");
    process.exit(2);
  }
  const memo = JSON.parse(readFileSync(path, "utf8")) as Memo;
  const run = await generateMemo(memo, createAnthropicLlm());
  console.log(run.markdown);
  console.log(`\n---\nPassed review: ${run.passed}. Attempts: ${run.attempts}.`);
  for (const c of run.usage.calls) console.log(`${c.step} #${c.attempt}: ${c.inputTokens} in, ${c.outputTokens} out, $${c.usd.toFixed(4)}, ${c.ms} ms`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(2);
});
