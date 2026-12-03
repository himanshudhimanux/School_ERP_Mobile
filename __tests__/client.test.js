/* eslint-env jest */
// API client: refresh-token storage, single in-flight refresh, retry after TOKEN_EXPIRED.
const store = {};
jest.mock('react-native-keychain', () => ({
  ACCESSIBLE: { AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 'x' },
  setGenericPassword: jest.fn(async (_u, p, o) => { store[o.service] = p; return true; }),
  getGenericPassword: jest.fn(async (o) => (store[o.service] ? { password: store[o.service] } : false)),
  resetGenericPassword: jest.fn(async (o) => { delete store[o.service]; return true; }),
}));

const { api, refreshSession, saveRefreshToken, setAccessToken, setSessionLostHandler, ApiError } = require('../src/api/client');

const json = (status, body) => Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) });

beforeEach(() => {
  global.fetch = jest.fn();
  for (const k of Object.keys(store)) delete store[k];
  setAccessToken(null);
});

test('refresh rotates the stored refresh token and sets the access token', async () => {
  await saveRefreshToken('r1');
  fetch.mockReturnValueOnce(json(200, { data: { accessToken: 'a2', refreshToken: 'r2', user: {}, tenant: null } }));
  const d = await refreshSession();
  expect(d.accessToken).toBe('a2');
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({ client: 'mobile', refreshToken: 'r1' });
  expect(store['school-erp-refresh']).toBe('r2');
});

test('concurrent refreshes share one request (a reused refresh token would revoke the session)', async () => {
  await saveRefreshToken('r1');
  fetch.mockReturnValue(json(200, { data: { accessToken: 'a2', refreshToken: 'r2' } }));
  await Promise.all([refreshSession(), refreshSession(), refreshSession()]);
  expect(fetch).toHaveBeenCalledTimes(1);
});

test('an expired access token is refreshed once and the request retried', async () => {
  await saveRefreshToken('r1');
  setAccessToken('old');
  fetch
    .mockReturnValueOnce(json(401, { success: false, error: { code: 'TOKEN_EXPIRED' } }))
    .mockReturnValueOnce(json(200, { data: { accessToken: 'new', refreshToken: 'r2' } }))
    .mockReturnValueOnce(json(200, { success: true, data: { ok: 1 } }));
  await expect(api.get('/context')).resolves.toEqual({ ok: 1 });
  expect(fetch.mock.calls[2][1].headers.Authorization).toBe('Bearer new');
});

test('a rejected refresh clears the stored token and reports the lost session', async () => {
  await saveRefreshToken('r1');
  setAccessToken('old');
  const lost = jest.fn();
  setSessionLostHandler(lost);
  fetch
    .mockReturnValueOnce(json(401, { error: { code: 'TOKEN_EXPIRED' } }))
    .mockReturnValueOnce(json(401, { error: { code: 'REFRESH_TOKEN_REUSED' } }));
  await expect(api.get('/context')).rejects.toBeInstanceOf(ApiError);
  expect(lost).toHaveBeenCalled();
  expect(store['school-erp-refresh']).toBeUndefined();
});

test('network failures become a friendly ApiError', async () => {
  fetch.mockRejectedValueOnce(new TypeError('Network request failed'));
  await expect(api.get('/context')).rejects.toMatchObject({ code: 'NETWORK_ERROR', status: 0 });
});

test('validation details map to field errors; empty params are dropped', async () => {
  fetch.mockReturnValueOnce(json(422, { error: { code: 'VALIDATION_ERROR', details: [{ field: 'body.reason', message: 'Too short' }] } }));
  const err = await api.post('/portal/leave-requests', {}).catch((e) => e);
  expect(err.fieldErrors()).toEqual({ reason: 'Too short' });
  fetch.mockReturnValueOnce(json(200, { data: [], meta: {} }));
  await api.list('/portal/fees', { studentId: undefined, limit: 5, q: '' });
  expect(fetch.mock.calls[1][0]).toMatch(/\/portal\/fees\?limit=5$/);
});
