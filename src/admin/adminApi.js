import { api } from "../services/api";

const qs = (params = {}) => {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== "" && v != null && v !== false) q.set(k, String(v));
  const s = q.toString();
  return s ? `?${s}` : "";
};
const enc = encodeURIComponent;

// Every call here hits /api/admin/*, which the server only allows for logged-in administrators.
export const adminApi = {
  overview: () => api.get("/admin/overview"),

  users: (p) => api.get(`/admin/users${qs(p)}`),
  user: (id) => api.get(`/admin/users/${enc(id)}`),
  setUserActive: (id, isActive) => api.patch(`/admin/users/${enc(id)}/status`, { isActive }),

  stories: (p) => api.get(`/admin/stories${qs(p)}`),
  story: (slug) => api.get(`/admin/stories/${enc(slug)}`),
  setStoryStatus: (slug, status, note = "") => api.patch(`/admin/stories/${enc(slug)}/status`, { status, note }),
  removeStory: (slug) => api.del(`/admin/stories/${enc(slug)}`),

  destinations: () => api.get("/admin/destinations"),
  destination: (slug) => api.get(`/admin/destinations/${enc(slug)}`),
  createDestination: (d) => api.post("/admin/destinations", d),
  updateDestination: (slug, d) => api.put(`/admin/destinations/${enc(slug)}`, d),
  setDestinationActive: (slug, isActive) => api.patch(`/admin/destinations/${enc(slug)}/active`, { isActive }),

  reviews: (p) => api.get(`/admin/reviews${qs(p)}`),
  removeReview: (id) => api.del(`/admin/reviews/${enc(id)}`),

  reports: (p) => api.get(`/admin/reports${qs(p)}`),
  setReportStatus: (id, status, note = "") => api.patch(`/admin/reports/${enc(id)}`, { status, note }),
  removeReported: (id) => api.post(`/admin/reports/${enc(id)}/remove-content`),

  messages: (p) => api.get(`/admin/messages${qs(p)}`),
  setMessageStatus: (id, status) => api.patch(`/admin/messages/${enc(id)}`, { status }),

  settings: () => api.get("/admin/settings"),
  updateSettings: (s) => api.put("/admin/settings", s),
  auditLog: (p) => api.get(`/admin/audit-log${qs(p)}`),
};
