import * as Keychain from 'react-native-keychain';
import { API_URL } from '../config';
import { reportReachable } from '../services/connectivity';

/**
 * API client for the mobile app.
 * - The refresh token is stored in the Android Keystore (react-native-keychain), never in plain storage.
 * - The access token lives only in memory.
 * - A 401 TOKEN_EXPIRED triggers one refresh (only one refresh request in flight, as the API
 *   revokes a session when a refresh token is reused) and the request is retried once.
 */
const SERVICE = 'school-erp-refresh';
let accessToken = null;
let refreshing = null;
let onSessionLost = () => {};

export const setSessionLostHandler = (fn) => {
  onSessionLost = fn;
};

export class ApiError extends Error {
  constructor(status, body) {
    super(body?.error?.message || (status === 0 ? 'Cannot reach the server. Check your internet connection.' : `Request failed (${status})`));
    this.status = status;
    this.code = body?.error?.code || (status === 0 ? 'NETWORK_ERROR' : 'REQUEST_FAILED');
    this.details = body?.error?.details;
  }

  fieldErrors() {
    if (!Array.isArray(this.details)) return {};
    return Object.fromEntries(this.details.filter((d) => d.field).map((d) => [d.field.replace(/^(body|query|params)\./, ''), d.message]));
  }
}

export async function saveRefreshToken(token) {
  if (token) await Keychain.setGenericPassword('refresh', token, { service: SERVICE, accessible: Keychain.ACCESSIBLE.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY });
}
async function readRefreshToken() {
  const c = await Keychain.getGenericPassword({ service: SERVICE });
  return c ? c.password : null;
}
export async function clearTokens() {
  accessToken = null;
  await Keychain.resetGenericPassword({ service: SERVICE });
}
export const setAccessToken = (t) => {
  accessToken = t;
};

async function rawFetch(url, options) {
  try {
    const res = await fetch(url, options);
    reportReachable(true);
    return res;
  } catch {
    reportReachable(false);
    throw new ApiError(0, null);
  }
}

/** Exchanges the stored refresh token for a new session (rotating the refresh token). */
export function refreshSession() {
  if (!refreshing) {
    refreshing = (async () => {
      const refreshToken = await readRefreshToken();
      if (!refreshToken) throw new ApiError(401, { error: { code: 'NO_SESSION', message: 'Please sign in' } });
      const res = await rawFetch(`${API_URL}/auth/refresh`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ client: 'mobile', refreshToken }) });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        if (res.status === 401) await clearTokens();
        throw new ApiError(res.status, body);
      }
      accessToken = body.data.accessToken;
      await saveRefreshToken(body.data.refreshToken);
      return body.data;
    })().finally(() => {
      refreshing = null;
    });
  }
  return refreshing;
}

function toQuery(params) {
  if (!params) return '';
  const parts = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`);
  return parts.length ? `?${parts.join('&')}` : '';
}

async function request(method, path, { body, params, retry = true } = {}) {
  const res = await rawFetch(`${API_URL}${path}${toQuery(params)}`, {
    method,
    headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => null);
  if (res.status === 401 && retry && json?.error?.code === 'TOKEN_EXPIRED') {
    try {
      await refreshSession();
    } catch (e) {
      if (e.status === 401) onSessionLost();
      throw e;
    }
    return request(method, path, { body, params, retry: false });
  }
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith('/auth/login')) onSessionLost();
    throw new ApiError(res.status, json);
  }
  return json;
}

export const api = {
  get: async (path, params) => (await request('GET', path, { params })).data,
  list: async (path, params) => {
    const r = await request('GET', path, { params });
    return { items: r.data, meta: r.meta };
  },
  post: async (path, body = {}) => (await request('POST', path, { body })).data,
  put: async (path, body = {}) => (await request('PUT', path, { body })).data,
  patch: async (path, body = {}) => (await request('PATCH', path, { body })).data,
  del: async (path, body) => (await request('DELETE', path, body === undefined ? {} : { body })).data,
};
