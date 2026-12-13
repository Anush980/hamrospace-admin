import { api, pageQuery } from '@/lib/api';
import type { Booking, Page, PageParams } from '@/types/api';

/**
 * The API has no "list all bookings" endpoint for admins, so bookings are looked up by id.
 */
export const bookingsApi = {
  get: (id: string) => api.get<Booking>(`/v1/bookings/${id}`),

  /** Admin only: marks the booking fee as paid (e.g. after a manual bank transfer). */
  markFeePaid: (id: string) => api.patch<void>(`/v1/bookings/${id}/fee-paid`),

  refundRequests: (page: PageParams) =>
    api.get<Page<Booking>>('/v1/bookings/admin/refunds', pageQuery(page)),

  processRefund: (id: string) =>
    api.post<Booking>(`/v1/bookings/admin/${id}/refund`),
};
