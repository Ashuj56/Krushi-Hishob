/**
 * cache.js — Lightweight per-farmer in-memory TTL cache.
 * Keys are strictly namespaced by `farmerId` to preserve tenant isolation.
 * Any write (POST/PUT/DELETE) for a farmer invalidates only that farmer's keys.
 */

const DEFAULT_TTL_MS = 60 * 1000; // 60 seconds
const MAX_ENTRIES = 1000;

const store = new Map();

function makeKey(farmerId, key) {
  return `f:${farmerId}:${key}`;
}

function getCache(farmerId, key) {
  const fullKey = makeKey(farmerId, key);
  const entry = store.get(fullKey);
  if (!entry) return undefined;
  if (Date.now() > entry.expiresAt) {
    store.delete(fullKey);
    return undefined;
  }
  return entry.value;
}

function setCache(farmerId, key, value, ttlMs = DEFAULT_TTL_MS) {
  const fullKey = makeKey(farmerId, key);
  if (store.has(fullKey)) store.delete(fullKey);
  while (store.size >= MAX_ENTRIES) {
    // Evict oldest entry (Map preserves insertion order)
    const firstKey = store.keys().next().value;
    if (firstKey === undefined) break;
    store.delete(firstKey);
  }
  store.set(fullKey, {
    value,
    expiresAt: Date.now() + ttlMs,
  });
}

function invalidateFarmer(farmerId) {
  const prefix = `f:${farmerId}:`;
  for (const k of store.keys()) {
    if (k.startsWith(prefix)) {
      store.delete(k);
    }
  }
}

module.exports = { getCache, setCache, invalidateFarmer };
