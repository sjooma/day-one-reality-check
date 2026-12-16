/**
 * Demo mode: replays saved memos so anyone can try the whole flow with no API keys and no model cost.
 * Turn it on with DEMO_MODE=1. The saved memos in src/lib/demo/ are real runs (see src/lib/demo/README.md).
 * The parcel lookup on the first screen still asks the county's free public data service, which needs no key.
 */
import type { RunEvent, RunResult, Stage } from "./events";
import { errorFor } from "./job";
import type { MemoInput } from "./input";
import atlanta from "@/lib/demo/atlanta.json";
import johnsCreek from "@/lib/demo/johns-creek.json";
import southFulton from "@/lib/demo/south-fulton.json";

export type DemoSample = { name: string; address: string; parcelId: string; price: number; bedrooms: number; result: RunResult };

export const DEMO_SAMPLES = [atlanta, johnsCreek, southFulton] as unknown as DemoSample[];

export const demoEnabled = (value: string | undefined): boolean => value === "1" || value?.toLowerCase() === "true";

const normalize = (id: string) => id.replace(/\s+/g, " ").trim();
const dollars = (n: number) => `$${n.toLocaleString("en-US")}`;

/** The one-line list shown to people in demo mode: what to type. */
export const demoChoices = (samples: DemoSample[] = DEMO_SAMPLES) => samples.map((s) => `${s.address}, asking ${dollars(s.price)}, ${s.bedrooms} bedrooms`);

export function findDemo(input: MemoInput, samples: DemoSample[] = DEMO_SAMPLES): DemoSample | null {
  return samples.find((s) => normalize(s.parcelId) === normalize(input.parcelId) && s.price === input.price && s.bedrooms === input.bedrooms) ?? null;
}

const STEPS: { stage: Stage; ms: number; detail?: (s: DemoSample) => string | undefined }[] = [
  { stage: "parcel", ms: 500, detail: (s) => s.address },
  { stage: "tax", ms: 500 },
  { stage: "rent", ms: 500 },
  { stage: "costs", ms: 500 },
  { stage: "writing", ms: 1500 },
  { stage: "checking", ms: 800 },
];

/** Streams the same events a real run would, then the saved result. `wait` is injectable so tests do not sleep. */
export async function runDemo(
  input: MemoInput,
  emit: (event: RunEvent) => void,
  options: { samples?: DemoSample[]; wait?: (ms: number) => Promise<void> } = {},
): Promise<void> {
  const samples = options.samples ?? DEMO_SAMPLES;
  const wait = options.wait ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const sample = findDemo(input, samples);
  if (!sample) {
    emit({
      type: "error",
      error: errorFor("invalid_input", `Demo mode has saved memos for only these deals: ${demoChoices(samples).join("; ")}.`),
    });
    return;
  }
  for (const step of STEPS) {
    emit({ type: "stage", stage: step.stage, state: "active" });
    await wait(step.ms);
    emit({ type: "stage", stage: step.stage, state: "done", detail: step.stage === "checking" ? (sample.result.passed ? "Passed" : "Needs care: see the warning at the top") : step.detail?.(sample) });
  }
  emit({ type: "result", result: sample.result });
}
