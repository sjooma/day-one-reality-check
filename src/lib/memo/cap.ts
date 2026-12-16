/**
 * Daily cap on memos, across the whole app. Each memo costs real money (about $0.20 to $0.40 of model time),
 * so the app writes at most MEMO_DAILY_CAP a day (default 10). The day rolls over at midnight US Eastern.
 *
 * Where the count lives:
 *  - Upstash Redis (free tier), when UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are set. This is the only
 *    option that is shared by every server instance, so it is the one that makes the cap real on Vercel.
 *    It needs an Upstash account (the Vercel Marketplace can create one). The code never creates one.
 *  - Otherwise a counter in this server's memory. That is exact on a laptop but on Vercel each warm instance
 *    keeps its own count and a restart resets it, so the cap is only approximate there.
 */
export const DEFAULT_DAILY_CAP = 10;

/** MEMO_DAILY_CAP as a whole number of memos. Missing or invalid means the default; 0 pauses memo writing. */
export function dailyCapFromEnv(value: string | undefined): number {
  if (value === undefined || value.trim() === "") return DEFAULT_DAILY_CAP;
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 ? n : DEFAULT_DAILY_CAP;
}

/** The calendar date in US Eastern time, like "2026-12-16". Fulton County is in that time zone. */
export function capDay(now: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export type CounterStore = {
  /** Adds 1 to the counter at `key` (creating it, expiring after ttlSeconds) and returns the new count. */
  incr(key: string, ttlSeconds: number): Promise<number>;
  /** Takes 1 off the counter and returns the new count. */
  decr(key: string): Promise<number>;
};

export function memoryStore(): CounterStore {
  const counts = new Map<string, number>();
  return {
    async incr(key) {
      const n = (counts.get(key) ?? 0) + 1;
      counts.set(key, n);
      return n;
    },
    async decr(key) {
      const n = Math.max(0, (counts.get(key) ?? 0) - 1);
      counts.set(key, n);
      return n;
    },
  };
}

/** Upstash's REST API: one POST with a list of Redis commands, no extra package needed. */
export function upstashStore(url: string, token: string, fetchImpl: typeof fetch = fetch): CounterStore {
  const run = async (commands: (string | number)[][]): Promise<number> => {
    const response = await fetchImpl(`${url.replace(/\/$/, "")}/pipeline`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(commands),
      cache: "no-store",
    });
    if (!response.ok) throw new Error(`The counter service answered HTTP ${response.status}.`);
    const body = (await response.json()) as { result?: unknown; error?: string }[];
    const first = body[0];
    if (!first || first.error || typeof first.result !== "number") throw new Error("The counter service gave an unexpected answer.");
    return first.result;
  };
  return {
    incr: (key, ttlSeconds) => run([["INCR", key], ["EXPIRE", key, ttlSeconds]]),
    decr: (key) => run([["DECR", key]]),
  };
}

let shared: CounterStore | undefined;

/** The counter this server should use, picked from the environment. */
export function storeFromEnv(env: Record<string, string | undefined> = process.env): { store: CounterStore; remote: boolean } {
  const url = env.UPSTASH_REDIS_REST_URL ?? env.KV_REST_API_URL;
  const token = env.UPSTASH_REDIS_REST_TOKEN ?? env.KV_REST_API_TOKEN;
  if (url && token) return { store: upstashStore(url, token), remote: true };
  shared ??= memoryStore();
  return { store: shared, remote: false };
}

export type Reservation = { ok: true; used: number; cap: number; release: () => Promise<void> } | { ok: false; cap: number };

/**
 * Takes one of today's memos. Do this before any paid work. If the cap is already used, nothing is taken.
 * Call `release()` if the memo could not be written (for example the parcel was not found), so errors do not use up the cap.
 */
export async function reserveMemo(store: CounterStore, cap: number, now: Date = new Date()): Promise<Reservation> {
  const key = `memo-count:${capDay(now)}`;
  const used = await store.incr(key, 2 * 24 * 60 * 60);
  if (used > cap) {
    await store.decr(key);
    return { ok: false, cap };
  }
  let released = false;
  return {
    ok: true,
    used,
    cap,
    release: async () => {
      if (released) return;
      released = true;
      await store.decr(key);
    },
  };
}
