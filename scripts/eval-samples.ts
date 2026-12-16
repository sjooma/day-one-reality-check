/**
 * Writes the 3 sample memos the report's Trust check uses, with the real model, and saves each whole run
 * (memo data, writer text, review result, token and cost log) to evals/results/samples/.
 *
 *   npm run eval:samples
 *
 * Calls the Anthropic API, so it costs money (about $0.20 to $0.35 a memo). Needs ANTHROPIC_API_KEY, HUD_API_TOKEN and
 * CENSUS_API_KEY in .env.local. Each run is also added to evals/results/runs.json, the log the speed and cost numbers come from.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createAnthropicLlm } from "@/lib/memo/llm";
import { generateMemo } from "@/lib/memo/pipeline";
import { lookupMillage } from "@/lib/millage/lookup";
import { lookupParcels } from "@/lib/parcel/lookup";
import { getRentEstimate } from "@/lib/rent/estimate";
import { buildMemo } from "@/lib/underwriting/memo";
import type { RunLog } from "@/lib/eval/scorecard";

/** Real Fulton County parcels. Prices are an asking price an investor might see; bedrooms are assumed where the county record has none. */
const SAMPLES = [
  { name: "atlanta", parcelId: "14 001700030389", price: 450000, bedrooms: 3, note: "836 Ponce De Leon Ter NE, City of Atlanta" },
  { name: "johns-creek", parcelId: "11 077003171647", price: 535000, bedrooms: 3, note: "405 Cadeleigh Ct, Johns Creek" },
  { name: "south-fulton", parcelId: "21 576112580472", price: 1150000, bedrooms: 3, note: "900 Magnolia Blossom Ct (2024 sale price used as the asking price; bedrooms assumed)" },
];

const RUNS = "evals/results/runs.json";

async function main() {
  for (const k of ["ANTHROPIC_API_KEY", "HUD_API_TOKEN", "CENSUS_API_KEY"]) {
    if (!process.env[k]) {
      console.error(`${k} is not set. Put it in .env.local first.`);
      process.exit(2);
    }
  }
  mkdirSync("evals/results/samples", { recursive: true });
  const runs: RunLog[] = existsSync(RUNS) ? JSON.parse(readFileSync(RUNS, "utf8")) : [];
  for (const s of SAMPLES) {
    const found = await lookupParcels(s.parcelId);
    if (found.parcels.length !== 1) throw new Error(`${s.parcelId}: expected one parcel, got ${found.parcels.length}`);
    const parcel = found.parcels[0];
    const rent = await getRentEstimate({ address: parcel.address, bedrooms: s.bedrooms }, { hudToken: process.env.HUD_API_TOKEN, censusKey: process.env.CENSUS_API_KEY });
    if (!rent.ok) throw new Error(`${s.parcelId}: ${rent.reason}`);
    const built = buildMemo({ parcel, price: s.price, bedrooms: s.bedrooms, millage: lookupMillage(parcel.taxDistrict), rent: rent.estimate });
    if (!built.ok) throw new Error(`${s.parcelId}: ${built.reason}`);
    const run = await generateMemo(built.memo, createAnthropicLlm());
    console.log(`${s.name}: passed review ${run.passed}, attempts ${run.attempts}, ${run.usage.calls.length} calls, $${run.usage.usd.toFixed(4)}, ${(run.usage.totalMs / 1000).toFixed(1)} s`);
    writeFileSync(
      `evals/results/samples/${s.name}.json`,
      `${JSON.stringify({ name: s.name, note: s.note, address: parcel.address, ranAt: new Date().toISOString(), passed: run.passed, attempts: run.attempts, failures: run.failures, memo: built.memo, writer: run.writer, markdown: run.markdown, usage: run.usage }, null, 2)}\n`,
    );
    runs.push({ label: `Sample: ${parcel.address}`, seconds: Number((run.usage.totalMs / 1000).toFixed(1)), usd: Number(run.usage.usd.toFixed(4)), calls: run.usage.calls.length, attempts: run.attempts, source: `npm run eval:samples, ${new Date().toISOString().slice(0, 10)}` });
  }
  writeFileSync(RUNS, `${JSON.stringify(runs, null, 2)}\n`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(2);
});
