const BASE = import.meta.env.VITE_API_URL || '';

export const getToken = () => localStorage.getItem('token');
export const setToken = (t) => localStorage.setItem('token', t);
export const getUser = () => {
  try {
    const raw = localStorage.getItem('apotek_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};
export const setUser = (user) => {
  if (user) localStorage.setItem('apotek_user', JSON.stringify(user));
  else localStorage.removeItem('apotek_user');
};
const dataCache = new Map();

export const getCachedData = (key) => dataCache.get(key) ?? null;
export const setCachedData = (key, value) => dataCache.set(key, value);
export const invalidateCache = (keys) => {
  if (!keys) {
    dataCache.clear();
    return;
  }
  const list = Array.isArray(keys) ? keys : [keys];
  for (const key of list) dataCache.delete(key);
};

export const clearToken = () => {
  localStorage.removeItem('token');
  localStorage.removeItem('apotek_user');
  dataCache.clear();
};

export async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(`${BASE}/api${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(getToken() && { Authorization: `Bearer ${getToken()}` }),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== '/auth/login') {
    clearToken();
    window.location.href = '/login';
  }
  if (!res.ok) throw new Error(data.message || 'Terjadi kesalahan.');
  return data;
}
