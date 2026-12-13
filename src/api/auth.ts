import { api } from '@/lib/api';
import type { AuthResponse, Profile } from '@/types/api';

export const authApi = {
  login: (email: string, password: string, rememberMe: boolean) =>
    api.post<AuthResponse>('/v1/auth/login', { email, password, rememberMe }, { auth: false }),

  logout: (refreshToken: string) => api.post<void>('/v1/auth/logout', { refreshToken }),

  /** The server returns fresh tokens after a password change. */
  changePassword: (currentPassword: string, newPassword: string) =>
    api.post<AuthResponse>('/v1/auth/change-password', { currentPassword, newPassword }),

  me: () => api.get<Profile>('/v1/profile/me'),
};
