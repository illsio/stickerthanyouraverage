const BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000').replace(
  /\/+$/,
  '',
);

const TOKEN_KEY = 'stickerwall_token';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function request(path, { method = 'GET', body, auth = false, isForm = false } = {}) {
  const headers = {};
  if (!isForm) headers['Content-Type'] = 'application/json';
  if (auth) {
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: isForm ? body : body ? JSON.stringify(body) : undefined,
  });

  if (res.status === 204) return null;

  const text = await res.text();
  const data = text ? JSON.parse(text) : null;

  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  baseUrl: BASE_URL,

  // Auth
  register: (payload) => request('/api/auth/register', { method: 'POST', body: payload }),
  login: (payload) => request('/api/auth/login', { method: 'POST', body: payload }),
  me: () => request('/api/auth/me', { auth: true }),

  // Stickers
  randomStickers: (count = 30) => request(`/api/stickers/random?count=${count}`),
  listStickers: (limit = 40, offset = 0) =>
    request(`/api/stickers?limit=${limit}&offset=${offset}`),
  getSticker: (id) => request(`/api/stickers/${id}`),
  deleteSticker: (id) => request(`/api/stickers/${id}`, { method: 'DELETE', auth: true }),
  upvote: (id) => request(`/api/stickers/${id}/upvote`, { method: 'POST', auth: true }),
  comment: (id, body) =>
    request(`/api/stickers/${id}/comments`, { method: 'POST', auth: true, body: { body } }),

  uploadSticker: (formData) =>
    request('/api/stickers/upload', { method: 'POST', auth: true, isForm: true, body: formData }),
  // Neue Sektionen
  mostLoved: (limit = 40) => request(`/api/stickers/most-loved?limit=${limit}`),
  myLikes: (limit = 40) => request(`/api/stickers/my-likes?limit=${limit}`, { auth: true }),
  myStickers: (limit = 40) => request(`/api/stickers/my-stickers?limit=${limit}`, { auth: true }),
  // Search
  search: (q, limit = 40) => request(`/api/stickers/search?q=${encodeURIComponent(q)}&limit=${limit}`),
};
