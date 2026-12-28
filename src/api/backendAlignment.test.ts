import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { amenitiesApi } from './amenities';
import { authApi } from './auth';
import { bookingsApi } from './bookings';
import { listingMetadataApi } from './listingMetadata';
import { ApiError } from '@/lib/api';
import { saveSession } from '@/lib/tokenStore';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('admin API alignment with current backend', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    saveSession({ accessToken: 'a', refreshToken: 'r', user: { email: 'admin@x.com', fullName: 'Admin', role: 'ADMIN' }, persist: false });
  });
  afterEach(() => vi.restoreAllMocks());


  it('uses unauthenticated current password reset endpoints', async () => {
    const f = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => json({ success: true, data: null }));
    await authApi.forgotPassword('admin@x.com');
    await authApi.resetPassword('admin@x.com', '123456', 'NewPass123');
    const first = f.mock.calls[0];
    const second = f.mock.calls[1];
    expect(String(first[0])).toMatch(/\/api\/v1\/auth\/forgot-password$/);
    expect(JSON.parse(String(first[1]!.body))).toEqual({ email: 'admin@x.com' });
    expect((first[1]!.headers as Record<string, string>).Authorization).toBeUndefined();
    expect(String(second[0])).toMatch(/\/api\/v1\/auth\/reset-password$/);
    expect(JSON.parse(String(second[1]!.body))).toEqual({ email: 'admin@x.com', token: '123456', newPassword: 'NewPass123' });
  });

  it('sends amenity create and update as JSON bodies without a payload switch', async () => {
    const f = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => json({ success: true, data: { id: 'a1' } }));
    const input = { name: 'Wi-Fi', description: 'Fast', iconUrl: '', featured: true, active: true };
    await amenitiesApi.create(input);
    await amenitiesApi.update('a1', input);
    const calls = f.mock.calls;
    expect(String(calls[0][0])).toMatch(/\/api\/v1\/amenities$/);
    expect(calls[0][1]!.method).toBe('POST');
    expect(JSON.parse(String(calls[0][1]!.body))).toEqual(input);
    expect(String(calls[1][0])).toMatch(/\/api\/v1\/amenities\/a1$/);
    expect(calls[1][1]!.method).toBe('PATCH');
    expect(JSON.parse(String(calls[1][1]!.body))).toEqual(input);
  });

  it('uses PATCH booking refund and settlement transfer paths', async () => {
    const f = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => json({ success: true, data: {} }));
    await bookingsApi.processRefund('b1');
    await bookingsApi.settlements(true, { page: 1, size: 10 });
    await bookingsApi.markGuestRefundTransferred('b1', { reference: 'KH-1', note: 'sent' });
    await bookingsApi.markHostPayoutTransferred('b1');
    const calls = f.mock.calls.map(([url, init]) => ({ url: String(url), method: init!.method }));
    expect(calls).toHaveLength(4);
    expect(calls[0]).toEqual({ url: expect.stringMatching(/\/api\/v1\/bookings\/b1\/refund$/), method: 'PATCH' });
    expect(calls[1].url).toContain('/api/v1/bookings/admin/settlements?pendingOnly=true');
    expect(calls[1].method).toBe('GET');
    expect(calls[2]).toEqual({ url: expect.stringMatching(/\/api\/v1\/bookings\/b1\/admin\/refund-transferred$/), method: 'PATCH' });
    expect(calls[3]).toEqual({ url: expect.stringMatching(/\/api\/v1\/bookings\/b1\/admin\/host-payout-transferred$/), method: 'PATCH' });
  });

  it('uses current spec link paths and surfaces backend 409 messages', async () => {
    const f = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(json({ success: true, data: {} }));
    await listingMetadataApi.unlinkSpecification('link-1');
    expect(String(f.mock.calls[0][0])).toMatch(/\/api\/v1\/admin\/listing-types\/specification-links\/link-1$/);

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      json({ success: false, message: "Cannot change specification code 'bedrooms' because 44 listing(s) still use it." }, 409),
    );
    const err = (await listingMetadataApi
      .updateSpecification('s1', { code: 'bedrooms_new', name: 'Bedrooms', inputType: 'NUMBER', options: [], active: true })
      .catch((e: unknown) => e)) as ApiError;
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(409);
    expect(err.message).toContain('Cannot change specification code');
  });
});
