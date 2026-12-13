import { api, pageQuery, type Query } from '@/lib/api';
import type { Amenity, AmenityInput, Page, PageParams } from '@/types/api';

export interface AmenityFilter {
  search?: string;
  isActive?: boolean;
  isFeatured?: boolean;
}

/**
 * The OpenAPI spec lists the amenity fields as query parameters on POST / PATCH.
 * If your backend really reads a JSON body, set VITE_AMENITY_PAYLOAD=body.
 */
const AS_BODY = (import.meta.env.VITE_AMENITY_PAYLOAD as string | undefined) === 'body';

const toQuery = (a: AmenityInput): Query => ({
  name: a.name,
  description: a.description,
  iconUrl: a.iconUrl,
  featured: a.featured,
  active: a.active,
});

export const amenitiesApi = {
  list: (filter: AmenityFilter, page: PageParams) =>
    api.get<Page<Amenity>>('/v1/amenities', { ...filter, ...pageQuery(page) }),

  create: (a: AmenityInput) =>
    AS_BODY
      ? api.post<Amenity>('/v1/amenities', a)
      : api.post<Amenity>(`/v1/amenities?${new URLSearchParams(cleanParams(toQuery(a)))}`),

  update: (id: string, a: AmenityInput) =>
    AS_BODY
      ? api.patch<Amenity>(`/v1/amenities/${id}`, a)
      : api.patch<Amenity>(`/v1/amenities/${id}?${new URLSearchParams(cleanParams(toQuery(a)))}`),

  remove: (id: string) => api.delete<void>(`/v1/amenities/${id}`),

  toggleActive: (id: string) => api.patch<Amenity>(`/v1/amenities/${id}/toggle-active`),
  toggleFeatured: (id: string) => api.patch<Amenity>(`/v1/amenities/${id}/toggle-featured`),
};

function cleanParams(q: Query): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(q)) {
    if (v === undefined || v === null || v === '') continue;
    out[k] = String(v);
  }
  return out;
}
