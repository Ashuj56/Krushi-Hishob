const API_ORIGIN = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");
const BASE = `${API_ORIGIN}/api`;
const QUEUE_KEY = "kh_offline_queue";
const SWR_PREFIX = "kh_swr_";

function getActiveFarmerId() {
  return localStorage.getItem("cottonhishob_farmer_id") || "1";
}

function getAuthToken() {
  return localStorage.getItem("cottonhishob_token") || "";
}

function swrKey(path, farmerId = getActiveFarmerId()) {
  return `${SWR_PREFIX}${farmerId}:${path}`;
}

export function readSwrCache(path) {
  try {
    const raw = localStorage.getItem(swrKey(path));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeSwrCache(path, data) {
  try {
    localStorage.setItem(swrKey(path), JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}

export function clearSwrCache(farmerId = getActiveFarmerId()) {
  try {
    const prefix = `${SWR_PREFIX}${farmerId}:`;
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k && k.startsWith(prefix)) localStorage.removeItem(k);
    }
  } catch {
    // ignore
  }
}

// ─── Offline Queue Helpers ───────────────────────────────────────────────────

function readQueue() {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeQueue(queue) {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
    window.dispatchEvent(new Event("kh-queue-changed"));
  } catch {
    // ignore
  }
}

export function getOfflineQueueCount() {
  const fid = getActiveFarmerId();
  return readQueue().filter((item) => String(item.farmerId) === String(fid)).length;
}

function enqueueOffline(path, body) {
  const queue = readQueue();
  queue.push({
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    farmerId: getActiveFarmerId(),
    path,
    method: "POST",
    body,
    createdAt: new Date().toISOString(),
  });
  writeQueue(queue);
}

// ─── Core Fetch Helpers ──────────────────────────────────────────────────────

async function request(path, options = {}, timeoutMs = 0) {
  const farmerId = getActiveFarmerId();
  const token = getAuthToken();

  let controller = null;
  let timer = null;
  if (timeoutMs > 0) {
    controller = new AbortController();
    timer = setTimeout(() => controller.abort(), timeoutMs);
  }

  try {
    const res = await fetch(`${BASE}${path}`, {
      credentials: "include",
      signal: controller ? controller.signal : options.signal,
      headers: {
        "Content-Type": "application/json",
        "X-Farmer-Id": farmerId,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {}),
      },
      ...options,
    });
    if (!res.ok) {
      let message = `Request failed (${res.status})`;
      try {
        const data = await res.json();
        if (data?.detail) message = data.detail;
      } catch {
        // ignore json parse error
      }
      const err = new Error(message);
      err.status = res.status;
      throw err;
    }
    return res.json();
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Stale-While-Revalidate GET:
 * - Caches every successful GET response in localStorage per farmer.
 * - If network fails while offline and cached data exists, returns cached data.
 */
async function getWithCache(path) {
  try {
    const data = await request(path);
    writeSwrCache(path, data);
    return data;
  } catch (err) {
    const cached = readSwrCache(path);
    if (cached !== null && (!navigator.onLine || !err.status)) {
      return cached;
    }
    throw err;
  }
}

/**
 * Resilient POST for field operations (weighing & payments):
 * - If offline or request times out after 5s / fails with network error,
 *   saves payload to localStorage (`kh_offline_queue`) and returns { queued: true }.
 * - Server validation/auth errors (4xx/5xx) still throw normally.
 */
async function postWithOfflineQueue(path, data) {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    enqueueOffline(path, data);
    return { queued: true, offline: true };
  }

  try {
    return await request(
      path,
      { method: "POST", body: JSON.stringify(data) },
      5000
    );
  } catch (err) {
    const isNetworkOrTimeout =
      err.name === "AbortError" ||
      !err.status ||
      err instanceof TypeError;
    if (isNetworkOrTimeout) {
      enqueueOffline(path, data);
      return { queued: true, offline: true };
    }
    throw err;
  }
}

/**
 * Syncs all queued offline requests for the active farmer when network returns.
 */
export async function syncOfflineQueue() {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return { synced: 0, remaining: getOfflineQueueCount() };
  }

  const fid = getActiveFarmerId();
  const allItems = readQueue();
  const mine = allItems.filter((item) => String(item.farmerId) === String(fid));
  if (mine.length === 0) return { synced: 0, remaining: 0 };

  const others = allItems.filter((item) => String(item.farmerId) !== String(fid));
  const remainingMine = [];
  let synced = 0;

  for (let i = 0; i < mine.length; i++) {
    const item = mine[i];
    try {
      await request(
        item.path,
        { method: item.method || "POST", body: JSON.stringify(item.body) },
        10000
      );
      synced++;
    } catch (err) {
      if (!err.status || err.name === "AbortError") {
        // Still offline / timed out — keep this and all subsequent items
        remainingMine.push(...mine.slice(i));
        break;
      }
      // Drop permanently invalid 4xx payload so it doesn't block the queue
    }
  }

  writeQueue([...others, ...remainingMine]);
  return { synced, remaining: remainingMine.length };
}

export const api = {
  // Synchronous SWR snapshot helper for 0ms initial render
  getCachedSnapshot: (today) => ({
    dashboard: readSwrCache(`/dashboard?today=${encodeURIComponent(today)}`),
    labourers: readSwrCache("/labourers?include_inactive=false"),
    fields: readSwrCache("/fields"),
    entries: readSwrCache("/entries?limit=80"),
    payments: readSwrCache("/payments?limit=80"),
  }),

  // Mobile + 4-digit PIN Registration & Login
  register: async (phone, pin, name) => {
    const res = await request("/settings/register", {
      method: "POST",
      body: JSON.stringify({ phone, pin, name }),
    });
    if (res?.token) localStorage.setItem("cottonhishob_token", res.token);
    return res;
  },

  login: async (phone, pin) => {
    const res = await request("/settings/login", {
      method: "POST",
      body: JSON.stringify({ phone, pin }),
    });
    if (res?.token) localStorage.setItem("cottonhishob_token", res.token);
    return res;
  },

  getDashboard: (today) => getWithCache(`/dashboard?today=${encodeURIComponent(today)}`),
  getSettings: () => getWithCache("/settings"),
  updateRate: (rate_per_kg) =>
    request("/settings/rate", {
      method: "PUT",
      body: JSON.stringify({ rate_per_kg }),
    }),

  getLabourers: (includeInactive = false) =>
    getWithCache(`/labourers?include_inactive=${includeInactive}`),
  createLabourer: (data) =>
    request("/labourers", { method: "POST", body: JSON.stringify(data) }),
  updateLabourer: (id, data) =>
    request(`/labourers/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteLabourer: (id) => request(`/labourers/${id}`, { method: "DELETE" }),

  getFields: () => getWithCache("/fields"),
  createField: (data) =>
    request("/fields", { method: "POST", body: JSON.stringify(data) }),
  updateField: (id, data) =>
    request(`/fields/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteField: (id) => request(`/fields/${id}`, { method: "DELETE" }),

  getEntries: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") qs.set(k, v);
    });
    const q = qs.toString();
    return getWithCache(`/entries${q ? `?${q}` : ""}`);
  },
  createEntry: (data) => postWithOfflineQueue("/entries", data),
  createBulkEntries: (data) => postWithOfflineQueue("/entries/bulk", data),
  updateEntry: (id, data) =>
    request(`/entries/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteEntry: (id) => request(`/entries/${id}`, { method: "DELETE" }),

  getPayments: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") qs.set(k, v);
    });
    const q = qs.toString();
    return getWithCache(`/payments${q ? `?${q}` : ""}`);
  },
  createPayment: (data) => postWithOfflineQueue("/payments", data),
  deletePayment: (id) => request(`/payments/${id}`, { method: "DELETE" }),

  getReports: (period, refDate) =>
    getWithCache(`/reports?period=${encodeURIComponent(period)}&ref_date=${encodeURIComponent(refDate)}`),
};
