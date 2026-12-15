/** Fills the writer's placeholders and lays the memo out as markdown, with the sources of every number shown. */
import type { Memo } from "@/lib/underwriting/memo";
import { textFields } from "./checks";
import { fillPlaceholders, flattenFacts, formatFact, placeholdersIn } from "./facts";
import type { Sentence } from "./llm";
import { DISCLAIMER_LINE, type Failure, type WriterOutput } from "./schema";

export type UsedNumber = { path: string; shown: string; sourceIds: string[] };

/** Every number that appears in the memo, as shown, with its source ids. */
export function usedNumbers(writer: WriterOutput, memo: Memo): UsedNumber[] {
  const facts = flattenFacts(memo);
  const seen = new Map<string, UsedNumber>();
  for (const { text } of textFields(writer)) {
    for (const path of placeholdersIn(text)) {
      const f = facts.get(path);
      if (f && !seen.has(path)) seen.set(path, { path, shown: formatFact(path, f.value), sourceIds: f.sources });
    }
  }
  return [...seen.values()];
}

/** The memo's sentences with numbers filled in, numbered for the LLM critic. */
export function sentencesOf(writer: WriterOutput, memo: Memo): Sentence[] {
  const facts = flattenFacts(memo);
  const out: Sentence[] = [];
  for (const { where, text } of textFields(writer)) {
    const filled = fillPlaceholders(text, facts);
    for (const part of filled.split(/(?<=[.!?])\s+/).filter((s) => s.trim() !== "")) {
      out.push({ id: `s${out.length + 1}`, where, text: part });
    }
  }
  return out;
}

const bullets = (items: string[], facts: ReturnType<typeof flattenFacts>) => items.map((t) => `- ${fillPlaceholders(t, facts)}`).join("\n");

export function renderMarkdown(writer: WriterOutput | null, memo: Memo, failures: Failure[]): string {
  const facts = flattenFacts(memo);
  const lines: string[] = [`# Deal memo: ${memo.parcel.address}`, ""];

  if (failures.length > 0) {
    lines.push(
      "> **Warning: this memo did not pass review.** Read it with care. What failed:",
      ...failures.map((f) => `> - ${f.where}: ${f.detail}`),
      "",
    );
  }
  if (writer === null) {
    lines.push("No memo text could be produced.", "");
  } else {
    lines.push(`**Verdict:** ${fillPlaceholders(writer.verdict.text, facts)}`, "");
    lines.push("## Key points", bullets(writer.keyPoints, facts), "");
    lines.push("## Cases");
    for (const name of ["base", "conservative", "downside"] as const) {
      lines.push(`- **${name[0].toUpperCase()}${name.slice(1)}:** ${fillPlaceholders(writer.cases[name], facts)}`);
    }
    lines.push("");
    if (writer.flags.length > 0) lines.push("## Flags", bullets(writer.flags, facts), "");
    lines.push("## Assumptions", bullets(writer.assumptions, facts), "");

    const used = usedNumbers(writer, memo);
    const ids = [...new Set(used.flatMap((u) => u.sourceIds))];
    lines.push("## Sources");
    for (const id of ids) {
      const s = memo.sources[id];
      if (!s) continue;
      const where = s.url ? s.url : `no web page (${s.kind})`;
      lines.push(`- ${s.label}: ${where}, retrieved ${s.retrievedAt ?? "date not recorded"}`);
    }
    lines.push("");
  }
  lines.push(DISCLAIMER_LINE);
  return lines.join("\n");
}
