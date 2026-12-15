/** Token, dollar and time logging for every model call. */

export const MODEL = "claude-sonnet-5-5";

/**
 * Dollars per million tokens for claude-sonnet-5-5 (standard, no caching).
 * Source: Anthropic's published model pricing, https://platform.claude.com/docs/en/about-claude/pricing (figures as listed 2026-11-03).
 * If the price changes, change it here: the cost shown is only as current as this line.
 */
export const PRICING = {
  inputPerMTok: 2,
  outputPerMTok: 10,
  source: "https://platform.claude.com/docs/en/about-claude/pricing",
  asOf: "2026-11-03",
} as const;

export type Usage = { inputTokens: number; outputTokens: number };
export type CallLog = { step: "write" | "review"; attempt: number; inputTokens: number; outputTokens: number; usd: number; ms: number };
export type UsageLog = { calls: CallLog[]; inputTokens: number; outputTokens: number; usd: number; totalMs: number };

export const costUsd = (u: Usage): number => (u.inputTokens * PRICING.inputPerMTok + u.outputTokens * PRICING.outputPerMTok) / 1_000_000;

export function summarizeUsage(calls: CallLog[], totalMs: number): UsageLog {
  return {
    calls,
    inputTokens: calls.reduce((a, c) => a + c.inputTokens, 0),
    outputTokens: calls.reduce((a, c) => a + c.outputTokens, 0),
    usd: calls.reduce((a, c) => a + c.usd, 0),
    totalMs,
  };
}

/** One readable line per memo, for the server log. */
export const usageLine = (u: UsageLog): string =>
  `memo: ${u.calls.length} model calls, ${u.inputTokens} input tokens, ${u.outputTokens} output tokens, $${u.usd.toFixed(4)}, ${(u.totalMs / 1000).toFixed(1)} s`;
