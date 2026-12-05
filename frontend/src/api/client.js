const BASE_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')
const TOKEN_KEY = 'supportdesk_token'

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
}

export class ApiError extends Error {
  constructor(message, status, errors = {}) {
    super(message)
    this.status = status
    this.errors = errors // { field: message } for validation errors
  }
}

async function request(path, { method = 'GET', body, params } = {}) {
  let url = `${BASE_URL}/api${path}`
  if (params) {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined),
    ).toString()
    if (qs) url += `?${qs}`
  }

  const token = tokenStore.get()
  const headers = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`

  let res
  try {
    res = await fetch(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
  } catch {
    throw new ApiError('Cannot reach the server. Check your connection and try again.', 0)
  }

  const data = await res.json().catch(() => null)
  if (!res.ok) {
    if (res.status === 401 && token) {
      // Session expired or invalid: log the user out everywhere.
      tokenStore.clear()
      window.dispatchEvent(new Event('auth:expired'))
    }
    const message = typeof data?.detail === 'string' ? data.detail : 'Something went wrong. Please try again.'
    throw new ApiError(message, res.status, data?.errors || {})
  }
  return data
}

export const authApi = {
  login: (email, password) => request('/auth/login', { method: 'POST', body: { email, password } }),
  register: (name, email, password) => request('/auth/register', { method: 'POST', body: { name, email, password } }),
  me: () => request('/auth/me'),
}

export const ticketsApi = {
  list: (params) => request('/tickets', { params }),
  stats: () => request('/tickets/stats'),
  get: (id) => request(`/tickets/${id}`),
  create: (data) => request('/tickets', { method: 'POST', body: data }),
  update: (id, data) => request(`/tickets/${id}`, { method: 'PATCH', body: data }),
  remove: (id) => request(`/tickets/${id}`, { method: 'DELETE' }),
  updateStatus: (id, status, note) =>
    request(`/tickets/${id}/status`, { method: 'PATCH', body: { status, note: note || null } }),
}
