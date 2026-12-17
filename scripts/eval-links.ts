/**
 * Checks that every number in the 3 sample memos points at a web page that loads.
 *
 *   npm run eval:links [-- "where this is running, in a few words"]
 *
 * Reads evals/results/samples/*.json (made by `npm run eval:samples`), lists every number a memo page shows with the web
 * pages its sources point to, requests each page once the way a browser would (no keys, no logins), and writes
 * evals/results/trust.json. Free; needs internet. Run it from an ordinary computer, not behind a proxy that adds keys,
 * or a page that needs a key will look fine here and fail for a reader.
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import { applyHandChecks, sampleFigures, type HandCheckedPage, type LinkResult, type TrustData } from "@/lib/eval/scorecard";
import type { WriterOutput } from "@/lib/memo/schema";
import type { Memo } from "@/lib/underwriting/memo";

const DIR = "evals/results/samples";
const BROWSER = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";

async function check(url: string): Promise<LinkResult> {
  try {
    const res = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(30000), headers: { "user-agent": BROWSER, accept: "text/html,application/json,application/pdf,*/*" } });
    await res.body?.cancel();
    return { ok: res.status >= 200 && res.status < 300, status: res.status };
  } catch (e) {
    return { ok: false, status: null, note: e instanceof Error ? e.message : String(e) };
  }
}

const HAND_CHECKED = (JSON.parse(readFileSync("evals/hand-checked-links.json", "utf8")) as { pages: HandCheckedPage[] }).pages;

async function main() {
  const files = readdirSync(DIR).filter((f) => f.endsWith(".json")).sort();
  if (files.length === 0) {
    console.error(`No samples in ${DIR}. Run: npm run eval:samples`);
    process.exit(2);
  }
  const data: TrustData = { checkedAt: new Date().toISOString(), ranFrom: process.argv[2] ?? `${os.platform()} ${os.arch()}, Node ${process.version}`, memos: [], figures: [], links: {} };
  for (const f of files) {
    const run = JSON.parse(readFileSync(`${DIR}/${f}`, "utf8")) as { name: string; address: string; passed: boolean; memo: Memo; writer: WriterOutput | null };
    if (!run.writer) continue;
    const figs = sampleFigures(run.name, run.memo, run.writer);
    data.memos.push({ name: run.name, address: run.address, passedReview: run.passed, figures: figs.length });
    data.figures.push(...figs);
  }
  const urls = [...new Set(data.figures.flatMap((f) => f.urls))];
  const queue = [...urls];
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let u = queue.shift(); u; u = queue.shift()) {
        data.links[u] = applyHandChecks(u, await check(u), HAND_CHECKED);
        console.log(`${data.links[u].ok ? "ok " : data.links[u].handCheckedOn ? "HND" : "BAD"} ${data.links[u].status ?? data.links[u].note} ${u.slice(0, 110)}`);
      }
    }),
  );
  mkdirSync("evals/results", { recursive: true });
  writeFileSync("evals/results/trust.json", `${JSON.stringify(data, null, 2)}\n`);
  const working = data.figures.filter((f) => f.urls.length > 0 && f.urls.every((u) => data.links[u]?.ok || data.links[u]?.handCheckedOn)).length;
  console.log(`\n${working} of ${data.figures.length} numbers have a working source link (pages checked by hand count; see evals/hand-checked-links.json). Saved evals/results/trust.json`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(2);
});
