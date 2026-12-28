import { api, pageQuery } from '@/lib/api';
import type { Amenity, AmenityInput, Page, PageParams } from '@/types/api';

export interface AmenityFilter {
  search?: string;
  isActive?: boolean;
  isFeatured?: boolean;
}

export const amenitiesApi = {
  list: (filter: AmenityFilter, page: PageParams) =>
    api.get<Page<Amenity>>('/v1/amenities', { ...filter, ...pageQuery(page) }),

  create: (a: AmenityInput) => api.post<Amenity>('/v1/amenities', a),

  update: (id: string, a: AmenityInput) => api.patch<Amenity>(`/v1/amenities/${id}`, a),

  remove: (id: string) => api.delete<void>(`/v1/amenities/${id}`),

  toggleActive: (id: string) => api.patch<Amenity>(`/v1/amenities/${id}/toggle-active`),
  toggleFeatured: (id: string) => api.patch<Amenity>(`/v1/amenities/${id}/toggle-featured`),
};
