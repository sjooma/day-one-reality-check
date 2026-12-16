/** What a memo run reports while it works, and how it ends. Shared by the server (job.ts) and the page. */
import type { Memo } from "@/lib/underwriting/memo";
import type { Failure, WriterOutput } from "./schema";

export type Stage = "parcel" | "tax" | "rent" | "costs" | "writing" | "checking";

export const STAGES: { id: Stage; label: string }[] = [
  { id: "parcel", label: "Finding the parcel" },
  { id: "tax", label: "Looking up the tax rate" },
  { id: "rent", label: "Finding the rent" },
  { id: "costs", label: "Working out costs and cases" },
  { id: "writing", label: "Writing the memo" },
  { id: "checking", label: "Checking the memo" },
];

export type RunErrorCode =
  | "no_parcel"
  | "ambiguous_parcel"
  | "no_tax_rate"
  | "tax_unavailable"
  | "rent_unavailable"
  | "service_down"
  | "writer_unavailable"
  | "credits_spent"
  | "cap_reached"
  | "cap_unavailable"
  | "invalid_input"
  | "unexpected";

/** What the page shows when a run cannot finish: what happened, and what to try. */
export type RunError = { code: RunErrorCode; title: string; what: string; tryThis: string };

export type RunResult = {
  memo: Memo;
  writer: WriterOutput;
  passed: boolean;
  failures: Failure[];
  attempts: number;
  seconds: number;
};

export type RunEvent =
  | { type: "stage"; stage: Stage; state: "pending" | "active" | "done"; detail?: string }
  | { type: "result"; result: RunResult }
  | { type: "error"; error: RunError };
