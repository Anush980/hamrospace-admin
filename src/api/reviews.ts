import { api, pageQuery } from '@/lib/api';
import type { Page, PageParams, Review } from '@/types/api';

export interface ReviewFilter {
  keyword?: string;
  listingId?: string;
  hidden?: boolean;
}

export const reviewsApi = {
  list: (filter: ReviewFilter, page: PageParams) =>
    api.get<Page<Review>>('/v1/admin/reviews', { ...filter, ...pageQuery(page) }),
  hide: (id: string) => api.patch<Review>(`/v1/admin/reviews/${id}/hide`),
  unhide: (id: string) => api.patch<Review>(`/v1/admin/reviews/${id}/unhide`),
  remove: (id: string) => api.delete<Review>(`/v1/admin/reviews/${id}`),
};
