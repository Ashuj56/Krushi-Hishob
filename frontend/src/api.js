const API_ORIGIN = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");
const BASE = `${API_ORIGIN}/api`;
const CACHE_PREFIX = "kh_cache_";
const QUEUE_PREFIX = "kh_sync_queue_";

function getActiveFarmerId() {
  return localStorage.getItem("cottonhishob_farmer_id") || "1";
}

function getAuthToken() {
  return localStorage.getItem("cottonhishob_token") || "";
}

function getLocalToday() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function cacheKey(path, farmerId = getActiveFarmerId()) {
  return `${CACHE_PREFIX}${farmerId}_${path}`;
}

function queueKey(farmerId = getActiveFarmerId()) {
  return `${QUEUE_PREFIX}${farmerId}`;
}

export function readLocalCache(path, farmerId = getActiveFarmerId()) {
  try {
    const raw = localStorage.getItem(cacheKey(path, farmerId));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeLocalCache(path, data, farmerId = getActiveFarmerId()) {
  try {
    localStorage.setItem(cacheKey(path, farmerId), JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}

export function clearSwrCache(farmerId = getActiveFarmerId()) {
  // Never clear cached view data if this farmer still has unsynced offline items
  if (getOfflineQueueCount(farmerId) > 0) return;
  try {
    const prefix = `${CACHE_PREFIX}${farmerId}_`;
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k && k.startsWith(prefix)) localStorage.removeItem(k);
    }
  } catch {
    // ignore
  }
}

// ─── Per-Farmer Offline Queue Helpers ────────────────────────────────────────

function readQueue(farmerId = getActiveFarmerId()) {
  try {
    const raw = localStorage.getItem(queueKey(farmerId));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeQueue(queue, farmerId = getActiveFarmerId()) {
  try {
    if (queue.length === 0) {
      localStorage.removeItem(queueKey(farmerId));
    } else {
      localStorage.setItem(queueKey(farmerId), JSON.stringify(queue));
    }
    window.dispatchEvent(new Event("kh-queue-changed"));
  } catch {
    // ignore
  }
}

export function getOfflineQueueCount(farmerId = getActiveFarmerId()) {
  return readQueue(farmerId).length;
}

function enqueueOffline(method, path, body, farmerId = getActiveFarmerId()) {
  const queue = readQueue(farmerId);
  queue.push({
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    method,
    path,
    body: body ?? null,
    timestamp: Date.now(),
  });
  writeQueue(queue, farmerId);
}

// ─── Optimistic Local Cache Updaters ─────────────────────────────────────────

function applyOptimisticCacheMutation(method, path, body) {
  const fid = getActiveFarmerId();
  const today = getLocalToday();
  const dashPath = `/dashboard?today=${encodeURIComponent(today)}`;
  const labsPath = "/labourers?include_inactive=false";
  const fieldsPath = "/fields";
  const entriesPath = "/entries?limit=80";
  const paymentsPath = "/payments?limit=80";

  const dash = readLocalCache(dashPath, fid);
  const labs = readLocalCache(labsPath, fid);
  const flds = readLocalCache(fieldsPath, fid);
  const ents = readLocalCache(entriesPath, fid);
  const pays = readLocalCache(paymentsPath, fid);

  // 1. Settings Rate
  if (method === "PUT" && path === "/settings/rate") {
    const rate = Number(body?.rate_per_kg ?? 10);
    writeLocalCache("/settings", { rate_per_kg: rate }, fid);
    if (dash) writeLocalCache(dashPath, { ...dash, rate_per_kg: rate }, fid);
    return { ok: true, offline: true, queued: true, rate_per_kg: rate };
  }

  // 2. Labourers
  if (path === "/labourers" && method === "POST") {
    const newLab = {
      id: `tmp_${Date.now()}`,
      name: body.name,
      phone: body.phone || "",
      notes: body.notes || "",
      is_active: true,
      total_kg: 0,
      total_earnings: 0,
      total_paid: 0,
      pending_balance: 0,
    };
    if (Array.isArray(labs)) writeLocalCache(labsPath, [...labs, newLab], fid);
    if (dash) {
      writeLocalCache(dashPath, { ...dash, active_labourers: Number(dash.active_labourers || 0) + 1 }, fid);
    }
    return { ok: true, offline: true, queued: true, ...newLab };
  }

  if (path.startsWith("/labourers/") && method === "PUT") {
    const id = path.split("/").pop();
    if (Array.isArray(labs)) {
      writeLocalCache(
        labsPath,
        labs.map((l) => (String(l.id) === String(id) ? { ...l, ...body } : l)),
        fid
      );
    }
    return { ok: true, offline: true, queued: true, id, ...body };
  }

  if (path.startsWith("/labourers/") && method === "DELETE") {
    const id = path.split("/").pop();
    if (Array.isArray(labs)) {
      writeLocalCache(labsPath, labs.filter((l) => String(l.id) !== String(id)), fid);
    }
    if (dash) {
      writeLocalCache(dashPath, { ...dash, active_labourers: Math.max(0, Number(dash.active_labourers || 0) - 1) }, fid);
    }
    return { ok: true, offline: true, queued: true, deleted: true, id };
  }

  // 3. Fields
  if (path === "/fields" && method === "POST") {
    const newFld = {
      id: `tmp_${Date.now()}`,
      name: body.name,
      area_acres: body.area_acres ?? null,
      notes: body.notes || "",
      total_kg: 0,
      total_earnings: 0,
      entry_count: 0,
    };
    if (Array.isArray(flds)) writeLocalCache(fieldsPath, [...flds, newFld], fid);
    if (dash) {
      writeLocalCache(dashPath, { ...dash, total_fields: Number(dash.total_fields || 0) + 1 }, fid);
    }
    return { ok: true, offline: true, queued: true, ...newFld };
  }

  if (path.startsWith("/fields/") && method === "PUT") {
    const id = path.split("/").pop();
    if (Array.isArray(flds)) {
      writeLocalCache(
        fieldsPath,
        flds.map((f) => (String(f.id) === String(id) ? { ...f, ...body } : f)),
        fid
      );
    }
    return { ok: true, offline: true, queued: true, id, ...body };
  }

  if (path.startsWith("/fields/") && method === "DELETE") {
    const id = path.split("/").pop();
    if (Array.isArray(flds)) {
      writeLocalCache(fldsPath ? fieldsPath : fieldsPath, flds.filter((f) => String(f.id) !== String(id)), fid);
    }
    if (dash) {
      writeLocalCache(dashPath, { ...dash, total_fields: Math.max(0, Number(dash.total_fields || 0) - 1) }, fid);
    }
    return { ok: true, offline: true, queued: true, deleted: true, id };
  }

  // 4. Entries (Single & Bulk)
  if ((path === "/entries" || path === "/entries/bulk") && method === "POST") {
    const rate = Number(body.rate_per_kg ?? dash?.rate_per_kg ?? 10);
    const items =
      path === "/entries/bulk"
        ? (body.items || []).map((it, idx) => ({
            id: `tmp_${Date.now()}_${idx}`,
            entry_date: body.entry_date,
            labourer_id: it.labourer_id,
            field_id: body.field_id,
            weight_kg: Number(it.weight_kg || 0),
            rate_per_kg: rate,
            amount: Math.round(Number(it.weight_kg || 0) * rate * 100) / 100,
            notes: it.notes || "",
          }))
        : [
            {
              id: `tmp_${Date.now()}`,
              entry_date: body.entry_date,
              labourer_id: body.labourer_id,
              field_id: body.field_id,
              weight_kg: Number(body.weight_kg || 0),
              rate_per_kg: rate,
              amount: Math.round(Number(body.weight_kg || 0) * rate * 100) / 100,
              notes: body.notes || "",
            },
          ];

    const labMap = new Map((labs || []).map((l) => [String(l.id), l.name]));
    const fldMap = new Map((flds || []).map((f) => [String(f.id), f.name]));
    const enriched = items.map((it) => ({
      ...it,
      labourer_name: labMap.get(String(it.labourer_id)) || "",
      field_name: fldMap.get(String(it.field_id)) || "",
    }));

    if (Array.isArray(ents)) writeLocalCache(entriesPath, [...enriched, ...ents], fid);

    const addedKg = enriched.reduce((s, r) => s + r.weight_kg, 0);
    const addedAmt = enriched.reduce((s, r) => s + r.amount, 0);

    if (Array.isArray(labs)) {
      writeLocalCache(
        labsPath,
        labs.map((l) => {
          const mine = enriched.filter((r) => String(r.labourer_id) === String(l.id));
          if (!mine.length) return l;
          const mKg = mine.reduce((s, r) => s + r.weight_kg, 0);
          const mAmt = mine.reduce((s, r) => s + r.amount, 0);
          return {
            ...l,
            total_kg: Math.round((Number(l.total_kg || 0) + mKg) * 100) / 100,
            total_earnings: Math.round((Number(l.total_earnings || 0) + mAmt) * 100) / 100,
            pending_balance: Math.round((Number(l.pending_balance || 0) + mAmt) * 100) / 100,
          };
        }),
        fid
      );
    }

    if (dash) {
      const isToday = enriched.some((r) => r.entry_date === today);
      writeLocalCache(
        dashPath,
        {
          ...dash,
          today_kg: isToday ? Math.round((Number(dash.today_kg || 0) + addedKg) * 100) / 100 : dash.today_kg,
          today_earnings: isToday ? Math.round((Number(dash.today_earnings || 0) + addedAmt) * 100) / 100 : dash.today_earnings,
          total_kg: Math.round((Number(dash.total_kg || 0) + addedKg) * 100) / 100,
          total_earnings: Math.round((Number(dash.total_earnings || 0) + addedAmt) * 100) / 100,
          pending_balance: Math.round((Number(dash.pending_balance || 0) + addedAmt) * 100) / 100,
          recent_entries: [...enriched, ...(dash.recent_entries || [])].slice(0, 20),
        },
        fid
      );
    }

    return path === "/entries/bulk"
      ? { ok: true, offline: true, queued: true, items: enriched }
      : { ok: true, offline: true, queued: true, ...enriched[0] };
  }

  if (path.startsWith("/entries/") && method === "DELETE") {
    const id = path.split("/").pop();
    if (Array.isArray(ents)) {
      writeLocalCache(entriesPath, ents.filter((e) => String(e.id) !== String(id)), fid);
    }
    return { ok: true, offline: true, queued: true, deleted: true, id };
  }

  // 5. Payments
  if (path === "/payments" && method === "POST") {
    const labMap = new Map((labs || []).map((l) => [String(l.id), l.name]));
    const amt = Math.round(Number(body.amount || 0) * 100) / 100;
    const newPay = {
      id: `tmp_${Date.now()}`,
      payment_date: body.payment_date,
      labourer_id: body.labourer_id,
      amount: amt,
      method: body.method || "Cash",
      notes: body.notes || "",
      labourer_name: labMap.get(String(body.labourer_id)) || "",
    };
    if (Array.isArray(pays)) writeLocalCache(paymentsPath, [newPay, ...pays], fid);
    if (Array.isArray(labs)) {
      writeLocalCache(
        labsPath,
        labs.map((l) =>
          String(l.id) === String(body.labourer_id)
            ? {
                ...l,
                total_paid: Math.round((Number(l.total_paid || 0) + amt) * 100) / 100,
                pending_balance: Math.round((Number(l.pending_balance || 0) - amt) * 100) / 100,
              }
            : l
        ),
        fid
      );
    }
    if (dash) {
      writeLocalCache(
        dashPath,
        {
          ...dash,
          total_paid: Math.round((Number(dash.total_paid || 0) + amt) * 100) / 100,
          pending_balance: Math.round((Number(dash.pending_balance || 0) - amt) * 100) / 100,
          recent_payments: [newPay, ...(dash.recent_payments || [])].slice(0, 10),
        },
        fid
      );
    }
    return { ok: true, offline: true, queued: true, ...newPay };
  }

  if (path.startsWith("/payments/") && method === "DELETE") {
    const id = path.split("/").pop();
    if (Array.isArray(pays)) {
      writeLocalCache(paymentsPath, pays.filter((p) => String(p.id) !== String(id)), fid);
    }
    return { ok: true, offline: true, queued: true, deleted: true, id };
  }

  return { ok: true, offline: true, queued: true };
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
 * - Falls back seamlessly to cached data when offline or on network failure.
 */
async function getWithCache(path) {
  const fid = getActiveFarmerId();
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    const cached = readLocalCache(path, fid);
    if (cached !== null) return cached;
  }

  try {
    const data = await request(path, {}, 8000);
    writeLocalCache(path, data, fid);
    return data;
  } catch (err) {
    const cached = readLocalCache(path, fid);
    if (cached !== null && (!navigator.onLine || !err.status || err.name === "AbortError")) {
      return cached;
    }
    throw err;
  }
}

/**
 * Offline-First Mutation (POST / PUT / DELETE):
 * - If offline or network times out / fails, queues { id, method, path, body, timestamp }
 *   in `kh_sync_queue_<farmerId>`, optimistically updates local GET caches, and returns
 *   { ok: true, offline: true, queued: true }.
 */
async function mutateWithOfflineQueue(method, path, body = null) {
  const fid = getActiveFarmerId();
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    enqueueOffline(method, path, body, fid);
    return applyOptimisticCacheMutation(method, path, body);
  }

  try {
    return await request(
      path,
      {
        method,
        ...(body !== null ? { body: JSON.stringify(body) } : {}),
      },
      5000
    );
  } catch (err) {
    const isNetworkOrTimeout =
      err.name === "AbortError" ||
      !err.status ||
      err instanceof TypeError;
    if (isNetworkOrTimeout) {
      enqueueOffline(method, path, body, fid);
      return applyOptimisticCacheMutation(method, path, body);
    }
    throw err;
  }
}

/**
 * FIFO Background Sync Engine:
 * - Processes `kh_sync_queue_<farmerId>` in exact chronological order when online.
 * - Removes each item as it succeeds.
 * - Refreshes core GET caches once the queue drains.
 */
let _syncing = false;
export async function syncOfflineQueue() {
  if (_syncing) return { synced: 0, remaining: getOfflineQueueCount() };
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return { synced: 0, remaining: getOfflineQueueCount() };
  }

  const fid = getActiveFarmerId();
  const queue = readQueue(fid).sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
  if (queue.length === 0) return { synced: 0, remaining: 0 };

  _syncing = true;
  const remaining = [];
  let synced = 0;

  try {
    for (let i = 0; i < queue.length; i++) {
      const item = queue[i];
      try {
        await request(
          item.path,
          {
            method: item.method || "POST",
            ...(item.body !== null ? { body: JSON.stringify(item.body) } : {}),
          },
          10000
        );
        synced++;
      } catch (err) {
        if (!err.status || err.name === "AbortError") {
          remaining.push(...queue.slice(i));
          break;
        }
        // Drop permanently invalid 4xx payload so it doesn't block subsequent FIFO items
      }
    }

    writeQueue(remaining, fid);

    // Refresh all cached GET endpoints once queue is empty
    if (remaining.length === 0 && synced > 0) {
      const today = getLocalToday();
      await Promise.allSettled([
        getWithCache(`/dashboard?today=${encodeURIComponent(today)}`),
        getWithCache("/labourers?include_inactive=false"),
        getWithCache("/fields"),
        getWithCache("/entries?limit=80"),
        getWithCache("/payments?limit=80"),
      ]);
    }
  } finally {
    _syncing = false;
  }

  return { synced, remaining: remaining.length };
}

export const api = {
  // Synchronous SWR snapshot helper for 0ms initial render
  getCachedSnapshot: (today) => ({
    dashboard: readLocalCache(`/dashboard?today=${encodeURIComponent(today)}`),
    labourers: readLocalCache("/labourers?include_inactive=false"),
    fields: readLocalCache("/fields"),
    entries: readLocalCache("/entries?limit=80"),
    payments: readLocalCache("/payments?limit=80"),
  }),

  // Mobile + 4-digit PIN Registration & Login (always requires network)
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
    mutateWithOfflineQueue("PUT", "/settings/rate", { rate_per_kg }),

  getLabourers: (includeInactive = false) =>
    getWithCache(`/labourers?include_inactive=${includeInactive}`),
  createLabourer: (data) => mutateWithOfflineQueue("POST", "/labourers", data),
  updateLabourer: (id, data) => mutateWithOfflineQueue("PUT", `/labourers/${id}`, data),
  deleteLabourer: (id) => mutateWithOfflineQueue("DELETE", `/labourers/${id}`),

  getFields: () => getWithCache("/fields"),
  createField: (data) => mutateWithOfflineQueue("POST", "/fields", data),
  updateField: (id, data) => mutateWithOfflineQueue("PUT", `/fields/${id}`, data),
  deleteField: (id) => mutateWithOfflineQueue("DELETE", `/fields/${id}`),

  getEntries: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") qs.set(k, v);
    });
    const q = qs.toString();
    return getWithCache(`/entries${q ? `?${q}` : ""}`);
  },
  createEntry: (data) =>
    mutateWithOfflineQueue("POST", "/entries", {
      ...data,
      client_tx_id: data.client_tx_id || (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}_${Math.random()}`),
    }),
  createBulkEntries: (data) => {
    const batchId = data.client_tx_id || (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}_${Math.random()}`);
    return mutateWithOfflineQueue("POST", "/entries/bulk", {
      ...data,
      client_tx_id: batchId,
      items: (data.items || []).map((it, idx) => ({
        ...it,
        client_tx_id: it.client_tx_id || `${batchId}_${idx}`,
      })),
    });
  },
  updateEntry: (id, data) => mutateWithOfflineQueue("PUT", `/entries/${id}`, data),
  deleteEntry: (id) => mutateWithOfflineQueue("DELETE", `/entries/${id}`),

  getPayments: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") qs.set(k, v);
    });
    const q = qs.toString();
    return getWithCache(`/payments${q ? `?${q}` : ""}`);
  },
  createPayment: (data) =>
    mutateWithOfflineQueue("POST", "/payments", {
      ...data,
      client_tx_id: data.client_tx_id || (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}_${Math.random()}`),
    }),
  deletePayment: (id) => mutateWithOfflineQueue("DELETE", `/payments/${id}`),

  getReports: (period, refDate) =>
    getWithCache(`/reports?period=${encodeURIComponent(period)}&ref_date=${encodeURIComponent(refDate)}`),
};
