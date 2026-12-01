const API_ORIGIN = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");
const BASE = `${API_ORIGIN}/api`;

function getActiveFarmerId() {
  return localStorage.getItem("cottonhishob_farmer_id") || "1";
}

function getAuthToken() {
  return localStorage.getItem("cottonhishob_token") || "";
}

async function request(path, options = {}) {
  const farmerId = getActiveFarmerId();
  const token = getAuthToken();
  const res = await fetch(`${BASE}${path}`, {
    credentials: "include",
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
    throw new Error(message);
  }
  return res.json();
}

export const api = {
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

  getDashboard: (today) => request(`/dashboard?today=${encodeURIComponent(today)}`),
  getSettings: () => request("/settings"),
  updateRate: (rate_per_kg) =>
    request("/settings/rate", {
      method: "PUT",
      body: JSON.stringify({ rate_per_kg }),
    }),

  getLabourers: (includeInactive = false) =>
    request(`/labourers?include_inactive=${includeInactive}`),
  createLabourer: (data) =>
    request("/labourers", { method: "POST", body: JSON.stringify(data) }),
  updateLabourer: (id, data) =>
    request(`/labourers/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deleteLabourer: (id) => request(`/labourers/${id}`, { method: "DELETE" }),

  getFields: () => request("/fields"),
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
    return request(`/entries${q ? `?${q}` : ""}`);
  },
  createEntry: (data) =>
    request("/entries", { method: "POST", body: JSON.stringify(data) }),
  createBulkEntries: (data) =>
    request("/entries/bulk", { method: "POST", body: JSON.stringify(data) }),
  deleteEntry: (id) => request(`/entries/${id}`, { method: "DELETE" }),

  getPayments: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") qs.set(k, v);
    });
    const q = qs.toString();
    return request(`/payments${q ? `?${q}` : ""}`);
  },
  createPayment: (data) =>
    request("/payments", { method: "POST", body: JSON.stringify(data) }),
  deletePayment: (id) => request(`/payments/${id}`, { method: "DELETE" }),

  getReports: (period, refDate) =>
    request(`/reports?period=${encodeURIComponent(period)}&ref_date=${encodeURIComponent(refDate)}`),
};
