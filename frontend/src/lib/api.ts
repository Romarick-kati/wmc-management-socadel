const BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:8080/api';
const TOKEN_KEY = 'wmc.token';

// A token is only ever a real string from the server. A missing or broken value (such as the text 'undefined')
// is treated as no token, so that the application never sends 'Bearer undefined'.
const cleanToken = (v: string | null) => (v && v !== 'undefined' && v !== 'null' && v.trim() !== '' ? v : null);
export const tokenStore = {
  get: () => cleanToken(localStorage.getItem(TOKEN_KEY)),
  set: (t: string) => { if (cleanToken(t)) localStorage.setItem(TOKEN_KEY, t); else localStorage.removeItem(TOKEN_KEY); },
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

export class ApiError extends Error {
  status: number;
  errors: Record<string, string>;
  constructor(message: string, status: number, errors: Record<string, string> = {}) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

let onUnauthorized: () => void = () => {};
export const setUnauthorizedHandler = (fn: () => void) => { onUnauthorized = fn; };

/* ---- Offline support -------------------------------------------------------------------------
 * Reads: the last successful answer of each request is kept on this device and is shown when the
 *        network is missing.
 * Writes (save, edit, step, unit, team, archive): when the network is missing they are kept in an
 *        outbox on this device and sent automatically, in order, when the connection returns.
 * Files (upload) still need the connection; they are not queued.
 */
const CACHE_PREFIX = 'wmc.cache:';
const OUTBOX_KEY = 'wmc.outbox';
type Queued = { id: string; method: string; path: string; body: unknown; at: string };

const outboxRead = (): Queued[] => { try { return JSON.parse(localStorage.getItem(OUTBOX_KEY) ?? '[]'); } catch { return []; } };
const outboxWrite = (list: Queued[]) => { localStorage.setItem(OUTBOX_KEY, JSON.stringify(list)); window.dispatchEvent(new Event('wmc:outbox')); };
export const outboxCount = () => outboxRead().length;

async function send(method: string, path: string, body?: unknown, extra?: Record<string, string>): Promise<Response> {
  const headers: Record<string, string> = { Accept: 'application/json', ...(extra ?? {}) };
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  return fetch(`${BASE}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
}

async function request<T>(method: string, path: string, body?: unknown, extra?: Record<string, string>): Promise<T> {
  const token = tokenStore.get();
  let res: Response;
  try {
    res = await send(method, path, body, extra);
  } catch {
    // No network: reads come from this device's copy; writes wait in the outbox.
    if (method === 'GET') {
      const cached = localStorage.getItem(CACHE_PREFIX + path);
      if (cached) return JSON.parse(cached) as T;
      throw new ApiError('network', 0);
    }
    const list = outboxRead();
    list.push({ id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, method, path, body, at: new Date().toISOString() });
    outboxWrite(list);
    // retry soon after a queued save, so that the next steps open as soon as the server is back
    setTimeout(() => { void flushOutbox(); }, 3000);
    setTimeout(() => { void flushOutbox(); }, 10000);
    return { queued: true } as unknown as T;
  }

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token) onUnauthorized();
    throw new ApiError(json.message ?? 'error', res.status, json.errors ?? {});
  }
  if (method === 'GET') { try { localStorage.setItem(CACHE_PREFIX + path, JSON.stringify(json)); } catch { /* storage full: keep working online */ } }
  return json as T;
}

/** Sends the queued changes in order. A change the server refuses (4xx) is dropped and kept in the rejected list. */
export async function flushOutbox(): Promise<void> {
  if (!navigator.onLine || !tokenStore.get()) return;
  let list = outboxRead();
  while (list.length) {
    const next = list[0];
    try {
      const res = await send(next.method, next.path, next.body);
      if (res.status >= 500 || res.status === 0) break; // server not ready: try again later
      if (!res.ok) { const rej = JSON.parse(localStorage.getItem('wmc.rejected') ?? '[]'); rej.push({ ...next, status: res.status }); localStorage.setItem('wmc.rejected', JSON.stringify(rej.slice(-50))); }
    } catch { break; }
    list = outboxRead().filter((x) => x.id !== next.id);
    outboxWrite(list);
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => { void flushOutbox(); });
  window.addEventListener('wmc:online-check', () => { void flushOutbox(); });
  setInterval(() => { void flushOutbox(); }, 30000);
}

export const api = {
  get: <T>(p: string) => request<T>('GET', p),
  post: <T>(p: string, b: unknown = {}, h?: Record<string, string>) => request<T>('POST', p, b, h),
  put: <T>(p: string, b: unknown = {}) => request<T>('PUT', p, b),
};

export const qs = (o: Record<string, string | number | undefined>) => {
  const p = new URLSearchParams();
  Object.entries(o).forEach(([k, v]) => { if (v !== undefined && v !== '') p.set(k, String(v)); });
  const s = p.toString();
  return s ? `?${s}` : '';
};

/** Multipart upload (browser sets the boundary). */
export async function upload<T>(path: string, form: FormData): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, { method: 'POST', headers, body: form });
  } catch {
    throw new ApiError('network', 0);
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok && res.status !== 422) {
    if (res.status === 401) onUnauthorized();
    throw new ApiError(json.message ?? 'error', res.status, json.errors ?? {});
  }
  return json as T;
}

/** Authenticated file download (an <a href> cannot send the bearer token). */
export async function fetchBlob(path: string): Promise<Blob> {
  const token = tokenStore.get();
  const res = await fetch(`${BASE}${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  if (!res.ok) throw new ApiError('error', res.status);
  return res.blob();
}

export function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export const del = <T,>(p: string, b?: unknown) => request<T>('DELETE', p, b);
export const post = <T,>(p: string, b: unknown = {}) => request<T>('POST', p, b);
