/**
 * A tiny in-memory cache for API responses. It lives as long as the server process, which is fine: HUD
 * publishes once a year and Census once a year, so a day's cache saves calls without serving stale data.
 * Keys must never contain an API key.
 */
export type Cache = {
  get(key: string, now: number): unknown | undefined;
  set(key: string, value: unknown, now: number): void;
};

export function createCache(ttlMs: number = 24 * 60 * 60 * 1000): Cache {
  const store = new Map<string, { value: unknown; expires: number }>();
  return {
    get(key, now) {
      const hit = store.get(key);
      if (!hit || hit.expires <= now) {
        store.delete(key);
        return undefined;
      }
      return hit.value;
    },
    set(key, value, now) {
      store.set(key, { value, expires: now + ttlMs });
    },
  };
}

/** Shared by the running app. Tests make their own. */
export const appCache = createCache();
