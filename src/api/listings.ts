import { api, pageQuery } from '@/lib/api';
import type { ListingDetail, ListingStatus, ListingSummary, Page, PageParams } from '@/types/api';

export interface ListingFilter {
  keyword?: string;
  status?: ListingStatus;
}

export const listingsApi = {
  list: (filter: ListingFilter, page: PageParams) =>
    api.get<Page<ListingSummary>>('/v1/admin/listings', { ...filter, ...pageQuery(page) }),

  get: (id: string) => api.get<ListingDetail>(`/v1/admin/listings/${id}`),

  /** Approve = ACTIVE, reject = REJECTED (with a reason the host can see). */
  setStatus: (id: string, status: ListingStatus, reason?: string) =>
    api.patch<ListingDetail>(`/v1/admin/listings/${id}/status`, { status, reason: reason || undefined }),

  setActive: (id: string, active: boolean) => api.patch<ListingDetail>(`/v1/admin/listings/${id}/active`, { active }),

  setVerified: (id: string, verified: boolean) =>
    api.patch<ListingDetail>(`/v1/admin/listings/${id}/verified`, { verified }),
};
