// One place that talks to the backend. The token lives in memory only, so a page refresh signs you out.
let token: string | null = null
let onUnauthorized: () => void = () => {}

export const setToken = (t: string | null) => { token = t }
export const setUnauthorizedHandler = (fn: () => void) => { onUnauthorized = fn }

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {}
  if (init.body) headers['Content-Type'] = 'application/json'
  if (token) headers['Authorization'] = `Bearer ${token}`
  const res = await fetch(path, { ...init, headers })
  const text = await res.text()
  let data: any = null
  try { data = text ? JSON.parse(text) : null } catch { /* not JSON */ }
  if (!res.ok) {
    if (res.status === 401 && token) onUnauthorized()
    const fallback = res.status === 403 ? 'Your role is not allowed to do this' : `Request failed (${res.status})`
    throw new ApiError(res.status, data?.message || data?.error || fallback)
  }
  return data as T
}

export const post = <T,>(path: string, body?: unknown) =>
  api<T>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) })
