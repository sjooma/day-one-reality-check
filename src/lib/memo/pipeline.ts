/**
 * Write the memo, check it, and retry with the reasons when it fails.
 * Order per attempt: writer -> code checks -> (only if those pass) LLM sentence review.
 * Up to 2 retries (3 attempts in all). After that the memo is returned with a visible warning that lists what failed.
 */
import type { Memo } from "@/lib/underwriting/memo";
import { checkEnding, codeChecks } from "./checks";
import type { Feedback, MemoLlm } from "./llm";
import { renderMarkdown, sentencesOf } from "./render";
import { WriterOutputSchema, type Failure, type WriterOutput } from "./schema";
import { costUsd, summarizeUsage, usageLine, type CallLog, type UsageLog } from "./usage";

export const MAX_RETRIES = 2;

export type MemoRun = {
  passed: boolean;
  writer: WriterOutput | null;
  failures: Failure[];
  attempts: number;
  markdown: string;
  usage: UsageLog;
};

/** Tells the caller which model call is starting or has finished, so the page can show progress. */
export type Progress = { step: "write" | "review"; attempt: number; maxAttempts: number; phase: "start" | "end" };

export type Options = { maxRetries?: number; log?: (line: string) => void; now?: () => number; onProgress?: (p: Progress) => void };

export async function generateMemo(memo: Memo, llm: MemoLlm, options: Options = {}): Promise<MemoRun> {
  const maxRetries = options.maxRetries ?? MAX_RETRIES;
  const log = options.log ?? ((line: string) => console.log(line));
  const now = options.now ?? (() => performance.now());
  const started = now();
  const calls: CallLog[] = [];
  const onProgress = options.onProgress ?? (() => {});
  const maxAttempts = maxRetries + 1;

  const timed = async <T extends { usage: { inputTokens: number; outputTokens: number } }>(step: CallLog["step"], attempt: number, run: () => Promise<T>) => {
    const t0 = now();
    onProgress({ step, attempt, maxAttempts, phase: "start" });
    const result = await run();
    onProgress({ step, attempt, maxAttempts, phase: "end" });
    calls.push({ step, attempt, ...result.usage, usd: costUsd(result.usage), ms: Math.round(now() - t0) });
    return result;
  };

  let feedback: Feedback | undefined;
  let writer: WriterOutput | null = null;
  let failures: Failure[] = [];
  let attempts = 0;

  for (let attempt = 1; attempt <= maxRetries + 1; attempt++) {
    attempts = attempt;
    failures = [];
    let draft: WriterOutput | null = null;
    try {
      const written = await timed("write", attempt, () => llm.write(memo, feedback));
      draft = WriterOutputSchema.parse(written.output);
    } catch (error) {
      failures = [{ check: "writer-output", where: "writer", detail: `The writer's reply could not be used: ${error instanceof Error ? error.message : String(error)}` }];
    }

    if (draft) {
      writer = draft;
      failures = codeChecks(draft, memo);
      if (failures.length === 0) {
        try {
          const sentences = sentencesOf(draft, memo);
          const reviewed = await timed("review", attempt, () => llm.review(memo, sentences));
          const byId = new Map(reviewed.output.sentences.map((s) => [s.id, s]));
          for (const s of sentences) {
            const r = byId.get(s.id);
            if (!r) failures.push({ check: "llm-review", where: s.where, detail: `The reviewer gave no verdict for: "${s.text}"` });
            else if (r.verdict === "fail") failures.push({ check: "llm-review", where: s.where, detail: `"${s.text}" — ${r.reason}` });
          }
        } catch (error) {
          failures.push({ check: "llm-review", where: "reviewer", detail: `The reviewer could not run: ${error instanceof Error ? error.message : String(error)}` });
        }
      }
    }

    if (failures.length === 0) break;
    feedback = { previous: draft ?? writer, failures: failures.map((f) => `${f.where}: ${f.detail}`) };
  }

  let markdown = renderMarkdown(writer, memo, failures);
  const ending = checkEnding(markdown);
  if (ending.length > 0) {
    failures = [...failures, ...ending];
    markdown = renderMarkdown(writer, memo, failures);
  }
  const usage = summarizeUsage(calls, Math.round(now() - started));
  log(usageLine(usage));
  return { passed: failures.length === 0, writer, failures, attempts, markdown, usage };
}
