import { api, pageQuery } from '@/lib/api';
import type { Booking, BookingStatus, BookingFeeStatus, Page, PageParams, PaymentMethod } from '@/types/api';
import type { Query } from '@/lib/api';

export type SettlementStatus = 'NONE' | 'PENDING' | 'TRANSFERRED' | 'NOT_REQUIRED' | string;

export interface AdminSettlement {
  bookingId: string;
  listingId: string;
  listingTitle: string;
  guestId: string;
  guestName?: string | null;
  guestPhone?: string | null;
  guestEmail?: string | null;
  hostId: string;
  hostName?: string | null;
  hostPhone?: string | null;
  hostPayoutKhaltiNumber?: string | null;
  hostPayoutAccountDetails?: string | null;
  bookingStatus: BookingStatus;
  bookingFeeStatus: BookingFeeStatus;
  paymentMethod?: PaymentMethod | null;
  paidAmount?: number | null;
  guestRefundAmount?: number | null;
  hostPayoutAmount?: number | null;
  guestRefundStatus?: SettlementStatus | null;
  hostPayoutStatus?: SettlementStatus | null;
  settlementRule?: string | null;
  guestRefundReference?: string | null;
  hostPayoutReference?: string | null;
  settlementNote?: string | null;
  guestRefundedAt?: string | null;
  hostPaidAt?: string | null;
  moveInDate?: string | null;
  createdAt?: string | null;
}


export interface AdminBookingSummary {
  id: string;
  listingId?: string | null;
  listingTitle?: string | null;
  guestName?: string | null;
  guestEmail?: string | null;
  hostName?: string | null;
  hostPhone?: string | null;
  totalPrice?: number | null;
  bookingFeeAmount?: number | null;
  status: BookingStatus;
  bookingFeeStatus: BookingFeeStatus;
  paymentMethod?: PaymentMethod | null;
  moveInDate?: string | null;
  createdAt?: string | null;
}

export interface AdminBookingFilter {
  keyword?: string;
  bookingStatus?: BookingStatus;
  bookingFeeStatus?: BookingFeeStatus;
  paymentMethod?: PaymentMethod;
  userId?: string;
  userMatch?: 'GUEST' | 'HOST' | 'EITHER';
  createdFrom?: string;
  createdTo?: string;
}

export interface SettlementTransferInput {
  reference?: string;
  note?: string;
}

export const bookingsApi = {
  adminList: (filter: AdminBookingFilter, page: PageParams) =>
    api.get<Page<AdminBookingSummary>>('/v1/bookings/admin', {
      ...(filter as Query),
      ...pageQuery(page),
    }),

  get: (id: string) => api.get<Booking>(`/v1/bookings/${id}`),

  /** Admin only: marks the booking fee as paid (e.g. after a manual bank transfer). */
  markFeePaid: (id: string) => api.patch<void>(`/v1/bookings/${id}/fee-paid`),

  refundRequests: (page: PageParams) =>
    api.get<Page<Booking>>('/v1/bookings/admin/refunds', pageQuery(page)),

  /**
   * Processes the booking refund in the backend (records the computed refund).
   * This does NOT send money; manual transfer must be recorded separately.
   */
  processRefund: (id: string, additionalDeduction?: number) =>
    api.patch<Booking>(`/v1/bookings/${id}/refund`, {
      additionalDeduction: additionalDeduction ?? undefined,
    }),

  settlements: (pendingOnly: boolean, page: PageParams) =>
    api.get<Page<AdminSettlement>>('/v1/bookings/admin/settlements', {
      pendingOnly,
      ...pageQuery(page),
    }),

  /** Records that the guest refund was manually sent in Khalti/bank (does not move money). */
  markGuestRefundTransferred: (id: string, body: SettlementTransferInput = {}) =>
    api.patch<AdminSettlement>(`/v1/bookings/${id}/admin/refund-transferred`, body),

  /** Records that the host payout was manually sent in Khalti/bank (does not move money). */
  markHostPayoutTransferred: (id: string, body: SettlementTransferInput = {}) =>
    api.patch<AdminSettlement>(`/v1/bookings/${id}/admin/host-payout-transferred`, body),
};
