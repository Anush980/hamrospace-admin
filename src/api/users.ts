import { api, pageQuery } from '@/lib/api';
import type { AdminUser, Page, PageParams, UserRole, UserStatus } from '@/types/api';

export interface UserFilter {
  keyword?: string;
  role?: UserRole;
  status?: UserStatus;
}

export const usersApi = {
  list: (filter: UserFilter, page: PageParams) =>
    api.get<Page<AdminUser>>('/v1/admin/users', { ...filter, ...pageQuery(page) }),

  get: (id: string) => api.get<AdminUser>(`/v1/admin/users/${id}`),

  setRole: (id: string, role: UserRole) => api.patch<AdminUser>(`/v1/admin/users/${id}/role`, { role }),

  /** `reason` (max 500 chars) is stored as the block reason. */
  setStatus: (id: string, status: UserStatus, reason?: string) =>
    api.patch<AdminUser>(`/v1/admin/users/${id}/status`, { status, reason: reason || undefined }),

  setVerification: (id: string, verified: boolean) =>
    api.patch<AdminUser>(`/v1/admin/users/${id}/verification`, { verified }),

  /** Sends a password reset email to the user. */
  sendPasswordReset: (id: string) => api.post<void>(`/v1/admin/users/${id}/reset-password`),
};
