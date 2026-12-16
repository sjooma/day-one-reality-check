"use client";

import { useCallback, useEffect, useState } from "react";
import { loadSaved, save, subscribeRun } from "@/lib/memo/client";
import type { RunError as RunErrorInfo, RunResult } from "@/lib/memo/events";
import type { MemoInput } from "@/lib/memo/input";
import MemoView from "./MemoView";
import RunError from "./RunError";
import RunProgress, { initialStages, type StageMap } from "./RunProgress";

type State = { phase: "running"; stages: StageMap; address?: string } | { phase: "done"; result: RunResult } | { phase: "error"; error: RunErrorInfo };

/** The memo page: starts the run, shows progress while it works, then the memo or a clear error. */
export default function MemoRunner({ input }: { input: MemoInput }) {
  const [state, setState] = useState<State>({ phase: "running", stages: initialStages() });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const saved = loadSaved(input);
    if (saved?.type === "result") {
      // A memo already finished in this browser tab: show it again instead of paying for a second run.
      const timer = setTimeout(() => setState({ phase: "done", result: saved.result }), 0);
      return () => clearTimeout(timer);
    }
    return subscribeRun(input, (event) => {
      if (event.type === "stage") {
        setState((s) => (s.phase !== "running" ? s : { ...s, address: event.stage === "parcel" && event.state === "done" && event.detail ? event.detail : s.address, stages: { ...s.stages, [event.stage]: { state: event.state, detail: event.detail ?? (event.state === "pending" ? undefined : s.stages[event.stage].detail) } } }));
      } else if (event.type === "result") {
        save(input, event);
        setState({ phase: "done", result: event.result });
      } else {
        setState({ phase: "error", error: event.error });
      }
    });
  }, [input, attempt]);

  const retry = useCallback(() => {
    setState({ phase: "running", stages: initialStages() });
    setAttempt((n) => n + 1);
  }, []);

  if (state.phase === "running") return <RunProgress stages={state.stages} address={state.address} />;
  if (state.phase === "error") return <RunError error={state.error} onRetry={retry} />;
  return <MemoView memo={state.result.memo} writer={state.result.writer} failures={state.result.failures} />;
}
