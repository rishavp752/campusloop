interface CacheEntry<T> {
  data: T;
  timestamp: number;
  ttlMs: number;
}

const memoryCache = new Map<string, CacheEntry<unknown>>();
const MAX_CACHE_ENTRIES = 120;

export function getCached<T>(key: string, allowStale = true): { data: T; isFresh: boolean } | null {
  const entry = memoryCache.get(key) as CacheEntry<T> | undefined;
  if (!entry) return null;
  const age = Date.now() - entry.timestamp;
  const isFresh = age <= entry.ttlMs;
  if (!isFresh && !allowStale) {
    memoryCache.delete(key);
    return null;
  }
  return { data: entry.data, isFresh };
}

export function setCached<T>(key: string, data: T, ttlMs = 30_000): void {
  if (memoryCache.size >= MAX_CACHE_ENTRIES && !memoryCache.has(key)) {
    const oldestKey = memoryCache.keys().next().value;
    if (oldestKey) memoryCache.delete(oldestKey);
  }
  memoryCache.set(key, {
    data,
    timestamp: Date.now(),
    ttlMs,
  });
}

export function invalidateCache(prefix?: string): void {
  if (!prefix) {
    memoryCache.clear();
    return;
  }
  memoryCache.forEach((_, key) => {
    if (key.startsWith(prefix)) {
      memoryCache.delete(key);
    }
  });
}
