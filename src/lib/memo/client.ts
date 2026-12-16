/**
 * Browser side of a memo run: starts it, reads the progress lines as they arrive, remembers a finished memo for this
 * browser tab so a refresh does not start (and pay for) a second run.
 */
import type { RunEvent } from "./events";
import type { MemoInput } from "./input";

export const runKey = (i: MemoInput) => JSON.stringify([i.parcelId, i.price, i.bedrooms, i.zip ?? "", i.insuranceQuote]);

/** Splits streamed text into complete lines, holding back a partial last line. */
export function splitLines(buffer: string): { lines: string[]; rest: string } {
  const parts = buffer.split("\n");
  const rest = parts.pop() ?? "";
  return { lines: parts.filter((l) => l.trim() !== ""), rest };
}

export async function readEvents(response: Response, onEvent: (e: RunEvent) => void): Promise<void> {
  if (!response.body) throw new Error("The server sent no data.");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    buffer += decoder.decode(value ?? new Uint8Array(), { stream: !done });
    const { lines, rest } = splitLines(buffer);
    buffer = rest;
    for (const line of lines) onEvent(JSON.parse(line) as RunEvent);
    if (done) break;
  }
  if (buffer.trim() !== "") onEvent(JSON.parse(buffer) as RunEvent);
}

type Listener = (e: RunEvent) => void;
const inflight = new Map<string, { events: RunEvent[]; listeners: Set<Listener> }>();

const unreachable: RunEvent = {
  type: "error",
  error: {
    code: "service_down",
    title: "We lost the connection",
    what: "The page couldn't reach our server, or the connection dropped while the memo was being written.",
    tryThis: "Check your signal and press Try again. If the memo was already being written it may have used one of today's memos.",
  },
};

/**
 * Starts a run, or joins one that is already going for the same inputs (React can mount a page twice in development,
 * and a double run would cost double). Late joiners get every event so far. Returns a function that stops listening.
 */
export function subscribeRun(input: MemoInput, listener: Listener): () => void {
  const key = runKey(input);
  let run = inflight.get(key);
  if (!run) {
    run = { events: [], listeners: new Set() };
    inflight.set(key, run);
    const current = run;
    const push = (e: RunEvent) => {
      current.events.push(e);
      current.listeners.forEach((l) => l(e));
    };
    void (async () => {
      try {
        const response = await fetch("/api/memo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) });
        if (!response.ok && response.headers.get("content-type")?.includes("application/json")) {
          const body = (await response.json()) as { error?: string };
          push({ type: "error", error: { code: "invalid_input", title: "Something in the form isn't right", what: body.error ?? "The server didn't accept the request.", tryThis: "Go back and check the form." } });
        } else {
          await readEvents(response, push);
          if (!current.events.some((e) => e.type === "result" || e.type === "error")) push(unreachable);
        }
      } catch {
        push(unreachable);
      } finally {
        inflight.delete(key);
      }
    })();
  }
  run.events.forEach(listener);
  run.listeners.add(listener);
  const joined = run;
  return () => joined.listeners.delete(listener);
}

const storageKey = (i: MemoInput) => `memo-result:${runKey(i)}`;
export function loadSaved(input: MemoInput): RunEvent | null {
  try {
    const raw = sessionStorage.getItem(storageKey(input));
    return raw ? (JSON.parse(raw) as RunEvent) : null;
  } catch {
    return null;
  }
}
export function save(input: MemoInput, event: RunEvent) {
  try {
    sessionStorage.setItem(storageKey(input), JSON.stringify(event));
  } catch {
    // storage full or blocked: the memo still shows, it just won't survive a refresh
  }
}
