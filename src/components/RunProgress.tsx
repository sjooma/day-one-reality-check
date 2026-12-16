"use client";

import { useEffect, useState } from "react";
import { STAGES, type Stage } from "@/lib/memo/events";

export type StageState = { state: "pending" | "active" | "done"; detail?: string };
export type StageMap = Record<Stage, StageState>;

export const initialStages = (): StageMap => Object.fromEntries(STAGES.map((s) => [s.id, { state: "pending" }])) as StageMap;

function Icon({ state }: { state: StageState["state"] }) {
  if (state === "done") return <span aria-hidden="true" className="flex h-6 w-6 items-center justify-center rounded-full bg-green-600 text-sm text-white">✓</span>;
  if (state === "active") return <span aria-hidden="true" className="h-6 w-6 animate-spin rounded-full border-2 border-zinc-300 border-t-zinc-900 dark:border-zinc-700 dark:border-t-zinc-50" />;
  return <span aria-hidden="true" className="h-6 w-6 rounded-full border-2 border-zinc-300 dark:border-zinc-700" />;
}

/** The six steps of a run, with the current one spinning, and a clock, because a run can take up to 2 minutes. */
export default function RunProgress({ stages, address }: { stages: StageMap; address?: string }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, []);
  const doneCount = STAGES.filter((s) => stages[s.id].state === "done").length;

  return (
    <section aria-label="Progress" className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Working on your memo</h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          {address ? `${address}. ` : ""}This can take up to 2 minutes. You can keep this page open.
        </p>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800" role="progressbar" aria-valuemin={0} aria-valuemax={STAGES.length} aria-valuenow={doneCount} aria-label="Steps finished">
        <div className="h-full bg-green-600 transition-all duration-500" style={{ width: `${(doneCount / STAGES.length) * 100}%` }} />
      </div>
      <ol className="space-y-4" role="status" aria-live="polite">
        {STAGES.map((s) => {
          const st = stages[s.id];
          return (
            <li key={s.id} className="flex items-start gap-3" aria-current={st.state === "active" ? "step" : undefined}>
              <Icon state={st.state} />
              <div className="min-w-0">
                <p className={`text-base ${st.state === "pending" ? "text-zinc-400 dark:text-zinc-600" : "font-medium text-zinc-900 dark:text-zinc-50"}`}>{s.label}</p>
                {st.detail && st.state !== "pending" && <p className="text-sm text-zinc-600 dark:text-zinc-400">{st.detail}</p>}
              </div>
            </li>
          );
        })}
      </ol>
      <p className="text-sm tabular-nums text-zinc-500 dark:text-zinc-400">
        {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")} elapsed
      </p>
    </section>
  );
}
