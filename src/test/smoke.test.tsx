import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '@/App';
import { AuthProvider } from '@/context/AuthContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { ToastProvider } from '@/context/ToastContext';
import { saveSession } from '@/lib/tokenStore';

const iso = '2026-11-20T10:00:00';
const page = <T,>(content: T[]) => ({ content, page: 0, size: 10, totalElements: content.length, totalPages: 1, hasNext: false, hasPrevious: false });

const listing = {
  id: 'l1',
  title: 'Sunny room in Kamalpokhari',
  rent: 12000,
  pricingType: 'PER_MONTH',
  address: 'Lal Darbar Marg, Kamalpokhari',
  area: 'Kamalpokhari, Kathmandu',
  propertyType: 'ROOM',
  roomType: 'ENTIRE_PLACE',
  verified: true,
  available: true,
  averageRating: 4.5,
  reviewCount: 2,
};
const detail = { ...listing, description: 'A bright and quiet room.', status: 'PENDING', latitude: 27.71, longitude: 85.32, images: [], amenities: [{ id: 'a1', name: 'Free Wi-Fi', featured: true, active: true }], houseRules: ['No smoking'], host: { userId: 'u2', email: 'sita@x.com', fullName: 'Sita Rai' }, createdAt: iso };
const users = [
  { id: 'u1', email: 'admin@x.com', role: 'ADMIN', status: 'ACTIVE', emailVerified: true, fullName: 'Admin One', createdAt: iso },
  { id: 'u2', email: 'sita@x.com', role: 'USER', status: 'SUSPENDED', emailVerified: false, fullName: 'Sita Rai', createdAt: iso },
];
const review = { id: 'r1', listingId: 'l1', authorId: 'u2', authorName: 'Sita Rai', rating: 4, comment: 'Lovely and quiet place', hidden: false, createdAt: iso };
const amenity = { id: 'a1', name: 'Free Wi-Fi', description: 'Fast internet', featured: true, active: true };
const booking = { id: 'b1', listingId: 'l1', listingTitle: 'Sunny room in Kamalpokhari', guestId: 'u2', guestName: 'Sita Rai', status: 'ACCEPTED', bookingFeeStatus: 'PENDING', bookingFeeAmount: 1200, totalPrice: 12000, createdAt: iso };
const refundableBooking = { ...booking, status: 'CANCELLED', refundAmount: 2500 };
const settlement = {
  bookingId: 'b1', listingId: 'l1', listingTitle: 'Sunny room in Kamalpokhari',
  guestId: 'u2', guestName: 'Sita Rai', guestEmail: 'sita@x.com', guestPhone: '9800000002',
  hostId: 'h1', hostName: 'Ramesh Host', hostPhone: '9800000001', hostPayoutKhaltiNumber: '9800000001',
  bookingStatus: 'CANCELLED', bookingFeeStatus: 'PAID', paymentMethod: 'KHALTI',
  paidAmount: 1200, guestRefundAmount: 2500, hostPayoutAmount: 9000,
  guestRefundStatus: 'PENDING', hostPayoutStatus: 'PENDING',
};
const appReleases = [
  { id: 'ar1', versionName: '1.0.0', versionCode: 1, releaseNotes: 'First release', fileSizeBytes: 2048, sha256: 'a'.repeat(64), fileName: 'app.apk', certificateSha256: 'b'.repeat(64), status: 'PUBLISHED', uploadedAt: iso, publishedAt: iso, downloadUrl: 'https://cdn.example.com/app.apk' },
  { id: 'ar2', versionName: '0.9.0', versionCode: 1, releaseNotes: 'Old release', fileSizeBytes: 1024, sha256: 'c'.repeat(64), fileName: 'old.apk', certificateSha256: 'b'.repeat(64), status: 'ARCHIVED', uploadedAt: iso, publishedAt: iso, downloadUrl: 'https://cdn.example.com/old.apk' },
];
const listingTypes = [{ id: 'lt1', code: 'ROOM', name: 'Room', icon: 'bed', allowedPurposes: ['FOR_RENT'], active: true }];
const specifications = [{ id: 'sp1', code: 'bedrooms', name: 'Bedrooms', inputType: 'NUMBER', unit: 'rooms', options: [], active: true }];
const typeSpecs = [{ id: 'tsp1', listingTypeId: 'lt1', specificationId: 'sp1', specificationCode: 'bedrooms', specificationName: 'Bedrooms', required: true, highlight: false, displayOrder: 1 }];
const typeAmenities = [{ id: 'ta1', listingTypeId: 'lt1', amenityId: 'a1', amenityName: 'Free Wi-Fi', displayOrder: 1 }];
let calls: Array<{ method: string; path: string; body?: any }> = [];

/** A tiny fake backend. */
function fakeApi(path: string, method: string, body?: any): unknown {
  const p = path.replace(/^https?:\/\/[^/]+/, '').replace(/^\/api/, '').split('?')[0];
  if (p === '/v1/auth/login') return { accessToken: 'a', refreshToken: 'r', emailVerified: true, fullName: body.email.startsWith('user') ? 'Plain User' : 'Admin One', email: body.email, role: body.email.startsWith('user') ? 'USER' : 'ADMIN' };
  if (p === '/v1/auth/forgot-password' || p === '/v1/auth/reset-password') return null;
  if (p === '/v1/auth/change-password') return { accessToken: 'new-a', refreshToken: 'new-r', emailVerified: true, fullName: 'Admin One', email: 'admin@x.com', role: 'ADMIN' };
  if (p === '/v1/profile/me') return { userId: 'u1', email: 'admin@x.com', role: 'ADMIN', fullName: 'Admin One', isEmailVerified: true, createdAt: iso };
  if (p === '/v1/health') return 'OK';
  if (p === '/v1/admin/users') return page(users);
  if (p.startsWith('/v1/admin/users/')) return users[1];
  if (p === '/v1/admin/listings') return page([listing]);
  if (p.startsWith('/v1/admin/listings/')) return detail;
  if (p === '/v1/admin/reviews') return page([review]);
  if (p === '/v1/amenities') return page([amenity]);
  if (p === '/v1/admin/listing-types') return page(listingTypes);
  if (p === '/v1/admin/app-releases') return appReleases;
  if (p === '/v1/admin/listing-types/specifications') return page(specifications);
  if (p === '/v1/admin/listing-types/lt1/specifications') return typeSpecs;
  if (p === '/v1/admin/listing-types/lt1/amenities') return typeAmenities;
  if (p === '/v1/bookings/b1') return booking;
  if (p === '/v1/bookings/admin/refunds') return page([refundableBooking]);
  if (p === '/v1/bookings/admin/settlements') return page([settlement]);
  if (p === '/v1/bookings/b1/refund' && method === 'PATCH') return refundableBooking;
  if (p === '/v1/bookings/b1/admin/refund-transferred' && method === 'PATCH') return { ...settlement, guestRefundStatus: 'TRANSFERRED' };
  if (p === '/v1/bookings/b1/admin/host-payout-transferred' && method === 'PATCH') return { ...settlement, hostPayoutStatus: 'TRANSFERRED' };
  throw new Error(`unmocked ${method} ${path}`);
}

let errors: unknown[][] = [];

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  errors = [];
  calls = [];
  vi.spyOn(console, 'error').mockImplementation((...a) => void errors.push(a));
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = String(input);
    const method = init?.method ?? 'GET';
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ method, path: url, body });
    try {
      return new Response(JSON.stringify({ success: true, data: fakeApi(url, method, body) }), { status: 200 });
    } catch (e) {
      return new Response(JSON.stringify({ success: false, message: String(e) }), { status: 500 });
    }
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function signIn() {
  saveSession({ accessToken: 'a', refreshToken: 'r', user: { email: 'admin@x.com', fullName: 'Admin One', role: 'ADMIN' }, persist: false });
}

function renderAt(path: string) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <ThemeProvider>
      <QueryClientProvider client={qc}>
        <ToastProvider>
          <MemoryRouter initialEntries={[path]}>
            <AuthProvider>
              <App />
            </AuthProvider>
          </MemoryRouter>
        </ToastProvider>
      </QueryClientProvider>
    </ThemeProvider>,
  );
}

describe('admin pages render against the API', { timeout: 20_000 }, () => {
  it('sends signed-out visitors to the login page', async () => {
    renderAt('/listings');
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeTruthy();
  });

  it('rejects accounts that are not administrators', async () => {
    renderAt('/login');
    fireEvent.change(await screen.findByPlaceholderText('admin@hamrospace.com'), { target: { value: 'user@x.com' } });
    fireEvent.change(screen.getByPlaceholderText('Your password'), { target: { value: 'secret123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText(/not an administrator/i)).toBeTruthy();
    expect(sessionStorage.getItem('hs-admin-session')).toBeNull();
  });

  it('signs an admin in and shows the dashboard', async () => {
    renderAt('/login');
    fireEvent.change(await screen.findByPlaceholderText('admin@hamrospace.com'), { target: { value: 'admin@x.com' } });
    fireEvent.change(screen.getByPlaceholderText('Your password'), { target: { value: 'secret123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    // the dashboard chunk (charts) is loaded lazily, so allow it a little longer the first time
    expect(await screen.findByRole('heading', { name: 'Dashboard' }, { timeout: 10_000 })).toBeTruthy();
  });

  it('dashboard shows counts, charts and the review queue', async () => {
    signIn();
    renderAt('/');
    expect(await screen.findByText('Waiting for review')).toBeTruthy();
    expect((await screen.findAllByText('Sunny room in Kamalpokhari')).length).toBeGreaterThan(0);
    expect(await screen.findByText('Listings by status')).toBeTruthy();
  });

  it('listings table and detail page', async () => {
    signIn();
    renderAt('/listings');
    const row = await screen.findByText('Sunny room in Kamalpokhari');
    fireEvent.click(row);
    expect(await screen.findByText('Approve and publish')).toBeTruthy();
    expect(screen.getByText('Reject with a reason')).toBeTruthy();
    expect(screen.getByText('Free Wi-Fi')).toBeTruthy();
  });

  it('users table opens a detail drawer with actions', async () => {
    signIn();
    renderAt('/users');
    fireEvent.click(await screen.findByText('sita@x.com'));
    expect(await screen.findByText('Account status')).toBeTruthy();
    expect(screen.getByText('Send password reset email')).toBeTruthy();
  });

  it('reviews, amenities, bookings and settings pages render', async () => {
    signIn();
    const { unmount } = renderAt('/reviews');
    expect(await screen.findByText('Lovely and quiet place')).toBeTruthy();
    unmount();

    const a = renderAt('/amenities');
    expect((await screen.findAllByText('Free Wi-Fi')).length).toBeGreaterThan(0);
    a.unmount();

    const b = renderAt('/bookings');
    expect(await screen.findByText('Find a booking')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Booking ID'), { target: { value: 'b1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Look up' }));
    expect(await screen.findByText('Mark booking fee as paid')).toBeTruthy();
    b.unmount();

    renderAt('/settings');
    expect(await screen.findByText('Change password')).toBeTruthy();
  });

  it('listing metadata page shows types, specs and links', async () => {
    signIn();
    renderAt('/listing-metadata');
    expect(await screen.findByText('Room')).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Type fields & amenities' }));
    expect(await screen.findByText('Bedrooms')).toBeTruthy();
    expect(await screen.findByText('Free Wi-Fi')).toBeTruthy();
  });

  it('money actions show amount, recipient and correct endpoints', async () => {
    signIn();
    renderAt('/bookings');
    expect(await screen.findByText('Pending refund requests')).toBeTruthy();
    const record = await screen.findByRole('button', { name: 'Record refund' });
    fireEvent.click(record);
    const refundDialog = await screen.findByRole('dialog');
    expect(within(refundDialog).getByText(/Rs 2,500/)).toBeTruthy();
    expect(within(refundDialog).getByText(/Sita Rai/)).toBeTruthy();
    fireEvent.click(within(refundDialog).getByRole('button', { name: 'Record refund' }));
    await waitFor(() => expect(calls.some((c) => c.method === 'PATCH' && c.path.includes('/v1/bookings/b1/refund'))).toBe(true));

    const transfer = await screen.findByRole('button', { name: 'Mark refund transferred' });
    fireEvent.click(transfer);
    expect(await screen.findByRole('heading', { name: 'Mark guest refund as transferred?' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Yes, transfer recorded' }));
    await waitFor(() => expect(calls.some((c) => c.method === 'PATCH' && c.path.includes('/v1/bookings/b1/admin/refund-transferred'))).toBe(true));
  });

  it('forgot password and reset password flows work from login', async () => {
    renderAt('/login');
    fireEvent.click(await screen.findByRole('link', { name: 'Forgot password?' }));
    expect(await screen.findByRole('heading', { name: 'Forgot password' })).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText('admin@hamrospace.com'), { target: { value: 'admin@x.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send reset code' }));
    expect(await screen.findByText(/reset code has been sent/i)).toBeTruthy();
    expect(calls.some((c) => c.path.includes('/v1/auth/forgot-password') && c.body?.email === 'admin@x.com')).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Enter reset code' }));
    expect(await screen.findByRole('heading', { name: 'Reset password' })).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText('6-digit code'), { target: { value: '123456' } });
    fireEvent.change(screen.getAllByLabelText(/New password|Confirm new password/)[0], { target: { value: 'NewPass123' } });
    fireEvent.change(screen.getAllByLabelText(/New password|Confirm new password/)[1], { target: { value: 'NewPass123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Reset password' }));
    expect(await screen.findByText(/Your password has been changed/i)).toBeTruthy();
    expect(calls.some((c) => c.path.includes('/v1/auth/reset-password') && c.body?.token === '123456')).toBe(true);
  });

  it('admin can change password from settings', async () => {
    signIn();
    renderAt('/settings');
    fireEvent.change(await screen.findByLabelText('Current password'), { target: { value: 'OldPass123' } });
    fireEvent.change(screen.getByLabelText(/^New password/), { target: { value: 'NewPass123' } });
    fireEvent.change(screen.getByLabelText(/^Confirm new password/), { target: { value: 'NewPass123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Update password' }));
    await waitFor(() => expect(calls.some((c) => c.path.includes('/v1/auth/change-password') && c.body?.newPassword === 'NewPass123')).toBe(true));
  });

  it('app releases page lists releases and warns before rollback', async () => {
    signIn();
    renderAt('/app-releases');
    expect(await screen.findByText('v1.0.0')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Roll back to this/i }));
    expect(await screen.findByText(/will not install an older version code/i)).toBeTruthy();
  });

  it('does not log React errors or warnings', async () => {
    signIn();
    renderAt('/');
    await screen.findByText('Waiting for review');
    await waitFor(() => expect(errors).toEqual([]));
  });
});
