import type { FieldError, PageParams } from '@/types/api';
import { clearSession, loadSession, saveSession } from './tokenStore';

/** Every error from the backend (or the network) becomes an ApiError. */
export class ApiError extends Error {
  status: number;
  code?: string;
  fieldErrors: FieldError[];

  constructor(message: string, status = 0, code?: string, fieldErrors: FieldError[] = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

export const API_BASE = ((import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '/api').replace(/\/+$/, '');

type QueryValue = string | number | boolean | null | undefined;
export type Query = Record<string, QueryValue>;

function toQueryString(query?: Query): string {
  if (!query) return '';
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue;
    params.set(key, String(value));
  }
  const s = params.toString();
  return s ? `?${s}` : '';
}

/** Query params for the backend's PaginationRequest (flattened). */
const SORTING = (import.meta.env.VITE_ENABLE_SORT as string | undefined) !== 'false';

export function pageQuery(p: PageParams = {}): Query {
  return {
    pageNumber: p.page ?? 0,
    pageSize: Math.min(50, Math.max(1, p.size ?? 10)),
    // Lists are sorted newest first. Set VITE_ENABLE_SORT=false if your backend rejects the sort field.
    sortBy: SORTING ? p.sortBy : undefined,
    sortDirection: SORTING ? p.sortDirection : undefined,
  };
}

// ---- session handling -------------------------------------------------------

let onAuthLost: (() => void) | null = null;
/** AuthContext registers a callback so an expired session sends the admin back to login. */
export function setAuthLostHandler(fn: (() => void) | null) {
  onAuthLost = fn;
}

let refreshing: Promise<boolean> | null = null;

/** Gets a new access token with the refresh token. Concurrent callers share one request. */
function refreshTokens(): Promise<boolean> {
  if (!refreshing) {
    refreshing = (async () => {
      const session = loadSession();
      if (!session) return false;
      try {
        const res = await fetch(`${API_BASE}/v1/auth/refresh-token`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken: session.refreshToken }),
        });
        if (!res.ok) return false;
        const json = await res.json();
        const data = json?.data;
        if (!data?.accessToken) return false;
        saveSession({ ...session, accessToken: data.accessToken, refreshToken: data.refreshToken ?? session.refreshToken });
        return true;
      } catch {
        return false;
      }
    })().finally(() => {
      refreshing = null;
    });
  }
  return refreshing;
}

// ---- requests ---------------------------------------------------------------

interface Options {
  query?: Query;
  body?: unknown;
  /** false for login / refresh: no bearer token and no automatic refresh */
  auth?: boolean;
}

function toError(status: number, json: any): ApiError {
  const errors: FieldError[] = Array.isArray(json?.errors)
    ? json.errors.map((e: any) => ({ field: String(e.field), message: String(e.message) }))
    : [];
  const message =
    (typeof json?.message === 'string' && json.message) || errors[0]?.message || (status ? `Request failed (${status})` : 'Request failed');
  return new ApiError(message, status, typeof json?.code === 'string' ? json.code : undefined, errors);
}

async function parse<T>(res: Response): Promise<T> {
  const text = await res.text();
  let json: any = null;
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
  }
  if (!res.ok) throw toError(res.status, json);
  // Normal responses are { success, message, data, ... }. A few endpoints return the object directly.
  if (json && typeof json === 'object' && 'success' in json) {
    if (json.success === false) throw toError(res.status, json);
    return json.data as T;
  }
  return json as T;
}

async function request<T>(method: string, path: string, opts: Options = {}, retried = false): Promise<T> {
  const { query, body, auth = true } = opts;
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth) {
    const s = loadSession();
    if (s) headers.Authorization = `Bearer ${s.accessToken}`;
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}${toQueryString(query)}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError('Cannot reach the server. Check your connection and that the backend is running.', 0);
  }

  if (res.status === 401 && auth && !retried) {
    if (await refreshTokens()) return request<T>(method, path, opts, true);
    clearSession();
    onAuthLost?.();
  }
  return parse<T>(res);
}

export const api = {
  get: <T>(path: string, query?: Query, opts?: Omit<Options, 'query' | 'body'>) => request<T>('GET', path, { ...opts, query }),
  post: <T>(path: string, body?: unknown, opts?: Omit<Options, 'body'>) => request<T>('POST', path, { ...opts, body }),
  patch: <T>(path: string, body?: unknown, opts?: Omit<Options, 'body'>) => request<T>('PATCH', path, { ...opts, body }),
  put: <T>(path: string, body?: unknown, opts?: Omit<Options, 'body'>) => request<T>('PUT', path, { ...opts, body }),
  delete: <T>(path: string, opts?: Options) => request<T>('DELETE', path, opts),
};
