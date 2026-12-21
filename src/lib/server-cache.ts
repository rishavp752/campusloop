// Lightweight, zero-dependency server-side TTL cache for public read endpoints.
// Safe across Next.js hot reloads and serverless warm containers.
interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

const MAX_ENTRIES = 200;

const globalStore = globalThis as unknown as {
  __hiveServerCache?: Map<string, CacheEntry<unknown>>;
};

const store =
  globalStore.__hiveServerCache ??
  (globalStore.__hiveServerCache = new Map<string, CacheEntry<unknown>>());

export function getServerCached<T>(key: string): T | null {
  const entry = store.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    store.delete(key);
    return null;
  }
  return entry.data as T;
}

export function setServerCached<T>(key: string, data: T, ttlMs = 10_000): void {
  if (store.size >= MAX_ENTRIES) {
    const now = Date.now();
    store.forEach((val, k) => {
      if (now > val.expiresAt) store.delete(k);
    });
    if (store.size >= MAX_ENTRIES) {
      const oldestKey = store.keys().next().value;
      if (oldestKey !== undefined) store.delete(oldestKey);
    }
  }
  store.set(key, { data, expiresAt: Date.now() + ttlMs });
}

export function invalidateServerCache(prefix?: string): void {
  if (!prefix) {
    store.clear();
    return;
  }
  store.forEach((_, key) => {
    if (key.startsWith(prefix)) {
      store.delete(key);
    }
  });
}
