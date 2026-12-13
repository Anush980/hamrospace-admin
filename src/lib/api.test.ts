import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, api, pageQuery } from './api';
import { saveSession } from './tokenStore';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('api client', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    saveSession({ accessToken: 'old', refreshToken: 'r1', user: { email: 'a@b.c', fullName: 'A', role: 'ADMIN' }, persist: false });
  });
  afterEach(() => vi.restoreAllMocks());

  it('unwraps the { success, data } envelope and sends the bearer token', async () => {
    const f = vi.spyOn(globalThis, 'fetch').mockResolvedValue(json({ success: true, data: { hello: 'world' } }));
    const out = await api.get<{ hello: string }>('/v1/x');
    expect(out).toEqual({ hello: 'world' });
    const [, init] = f.mock.calls[0];
    expect((init!.headers as Record<string, string>).Authorization).toBe('Bearer old');
  });

  it('returns raw objects for endpoints that do not use the envelope', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(json({ id: '1', name: 'Wi-Fi' }));
    expect(await api.patch<{ id: string }>('/v1/amenities/1/toggle-active')).toEqual({ id: '1', name: 'Wi-Fi' });
  });

  it('drops empty query values and flattens pagination', async () => {
    const f = vi.spyOn(globalThis, 'fetch').mockResolvedValue(json({ success: true, data: [] }));
    await api.get('/v1/admin/users', { keyword: '', role: 'ADMIN', status: undefined, ...pageQuery({ page: 2, size: 99 }) });
    const url = String(f.mock.calls[0][0]);
    expect(url).toContain('role=ADMIN');
    expect(url).toContain('pageNumber=2');
    expect(url).toContain('pageSize=50'); // clamped to the API maximum
    expect(url).not.toContain('keyword');
    expect(url).not.toContain('status');
  });

  it('turns error responses into ApiError with field errors', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(json({ success: false, message: 'Invalid', errors: [{ field: 'name', message: 'required' }] }, 400));
    const err = (await api.post('/v1/x', {}).catch((e: unknown) => e)) as ApiError;
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(400);
    expect(err.fieldErrors[0]).toEqual({ field: 'name', message: 'required' });
  });

  it('refreshes the token once on 401 and retries the request', async () => {
    const f = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(json({ success: false, message: 'expired' }, 401))
      .mockResolvedValueOnce(json({ success: true, data: { accessToken: 'new', refreshToken: 'r2' } }))
      .mockResolvedValueOnce(json({ success: true, data: 'ok' }));
    expect(await api.get<string>('/v1/x')).toBe('ok');
    expect(f).toHaveBeenCalledTimes(3);
    const retry = f.mock.calls[2][1]!.headers as Record<string, string>;
    expect(retry.Authorization).toBe('Bearer new');
  });
});
