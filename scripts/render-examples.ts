/** Renders the two example memos (hand-written text, real numbers) into src/lib/memo/examples/*.md. Free: no model call. */
import { writeFileSync } from "node:fs";
import { codeChecks } from "@/lib/memo/checks";
import { examples } from "@/lib/memo/fixtures/examples";
import { renderMarkdown } from "@/lib/memo/render";

for (const e of examples) {
  const failures = codeChecks(e.writer, e.memo);
  if (failures.length) throw new Error(`${e.id} fails the code checks: ${JSON.stringify(failures)}`);
  writeFileSync(`src/lib/memo/examples/memo-${e.id}.md`, renderMarkdown(e.writer, e.memo, []) + "\n");
  console.log(`wrote memo-${e.id}.md`);
}
