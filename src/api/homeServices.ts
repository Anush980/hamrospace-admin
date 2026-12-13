import { api, pageQuery } from '@/lib/api';
import type { Page, PageParams } from '@/types/api';

export interface HomeServiceItem {
  id: string;
  categoryId: string;
  categoryName: string;
  categoryIconKey?: string | null;
  name: string;
  photoUrl?: string | null;
  description?: string | null;
  servicesOffered?: string | null;
  serviceCharge?: number | null;
  phoneNumber: string;
  whatsappNumber?: string | null;
  address?: string | null;
  city?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  active: boolean;
  approvalStatus?: 'PENDING' | 'APPROVED' | 'REJECTED' | string | null;
  rejectionReason?: string | null;
  ownerId?: string | null;
}

export interface ServiceCategoryItem {
  id: string;
  name: string;
  iconKey?: string | null;
  description?: string | null;
  active: boolean;
}

export interface ServiceTemplateItem {
  id: string;
  categoryId: string;
  categoryName: string;
  name: string;
  active: boolean;
}

export interface HomeServiceInput {
  categoryId: string;
  name: string;
  description?: string | null;
  servicesOffered?: string | null;
  serviceCharge?: number | null;
  phoneNumber: string;
  whatsappNumber?: string | null;
  address?: string | null;
  city?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  active: boolean;
}

export const homeServicesApi = {
  list: (
    filter: { categoryId?: string; active?: boolean; status?: string; q?: string },
    page: PageParams,
  ) =>
    api.get<Page<HomeServiceItem>>('/v1/admin/home-services', {
      ...filter,
      ...pageQuery(page),
    }),

  approval: (id: string, status: 'APPROVED' | 'REJECTED' | 'PENDING', reason?: string) =>
    api.patch<HomeServiceItem>(`/v1/admin/home-services/${id}/approval`, undefined, {
      query: {
        status,
        reason: reason?.trim() || undefined,
      },
    }),

  create: (body: HomeServiceInput) =>
    api.post<HomeServiceItem>('/v1/admin/home-services', body),

  update: (id: string, body: HomeServiceInput) =>
    api.put<HomeServiceItem>(`/v1/admin/home-services/${id}`, body),

  remove: (id: string) => api.delete<void>(`/v1/admin/home-services/${id}`),

  categories: () =>
    api.get<ServiceCategoryItem[]>('/v1/admin/home-services/categories'),

  createCategory: (body: { name: string; iconKey?: string | null; description?: string | null; active: boolean }) =>
    api.post<ServiceCategoryItem>('/v1/admin/home-services/categories', body),

  updateCategory: (
    id: string,
    body: { name: string; iconKey?: string | null; description?: string | null; active: boolean },
  ) => api.put<ServiceCategoryItem>(`/v1/admin/home-services/categories/${id}`, body),

  deleteCategory: (id: string) =>
    api.delete<void>(`/v1/admin/home-services/categories/${id}`),

  templates: (categoryId?: string) =>
    api.get<ServiceTemplateItem[]>('/v1/admin/home-services/templates', {
      categoryId: categoryId || undefined,
    }),

  createTemplate: (body: { categoryId: string; name: string; active: boolean }) =>
    api.post<ServiceTemplateItem>('/v1/admin/home-services/templates', body),

  updateTemplate: (id: string, body: { categoryId: string; name: string; active: boolean }) =>
    api.put<ServiceTemplateItem>(`/v1/admin/home-services/templates/${id}`, body),

  deleteTemplate: (id: string) =>
    api.delete<void>(`/v1/admin/home-services/templates/${id}`),
};
