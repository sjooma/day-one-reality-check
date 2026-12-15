import { z } from "zod";

/** What the memo writer returns. Text fields hold {{placeholders}}, never digits. */
export const WriterOutputSchema = z.object({
  verdict: z.object({
    action: z.enum(["offer_up_to_max", "pass"]),
    text: z.string(),
  }),
  keyPoints: z.array(z.string()),
  cases: z.object({ base: z.string(), conservative: z.string(), downside: z.string() }),
  flags: z.array(z.string()),
  assumptions: z.array(z.string()),
});
export type WriterOutput = z.infer<typeof WriterOutputSchema>;

/** What the LLM critic returns: one verdict per numbered sentence. */
export const CriticOutputSchema = z.object({
  sentences: z.array(
    z.object({
      id: z.string(),
      verdict: z.enum(["pass", "fail"]),
      reason: z.string(),
    }),
  ),
});
export type CriticOutput = z.infer<typeof CriticOutputSchema>;

export type Failure = { check: string; where: string; detail: string };

export const DISCLAIMER_LINE = "This memo is not legal, tax or financial advice.";
