import { api, pageQuery } from '@/lib/api';
import type { Page, PageParams } from '@/types/api';

export type BroadcastAudience =
  | 'ALL_USERS'
  | 'HOSTS'
  | 'GUESTS'
  | 'ALL_DEVICES'
  | 'SPECIFIC_USERS';

export type RepeatFrequency = 'NONE' | 'DAILY' | 'WEEKLY' | 'MONTHLY';

export interface PromotionalNotificationInput {
  title: string;
  message: string;
  category?: 'PROMOTION' | 'ANNOUNCEMENT' | 'IMPORTANT';
  audience: BroadcastAudience;
  recipientIds?: string[];
  scheduledAt?: string | null;
  repeatFrequency?: RepeatFrequency;
  repeatUntil?: string | null;
}

export interface AdminBroadcastItem {
  id: string;
  title: string;
  message: string;
  category: string;
  type: string;
  status: 'SCHEDULED' | 'SENT' | 'STOPPED' | 'FAILED' | string;
  scheduledAt?: string | null;
  sentAt?: string | null;
  repeatFrequency?: RepeatFrequency | string | null;
  repeatUntil?: string | null;
  createdAt?: string | null;
}

export const notificationsApi = {
  sendPromotional: (body: PromotionalNotificationInput) =>
    api.post<{ sentCount: number }>('/v1/admin/notifications/promotional', body),

  broadcasts: (status: string | undefined, page: PageParams) =>
    api.get<Page<AdminBroadcastItem>>('/v1/admin/notifications/broadcasts', {
      status: status || undefined,
      ...pageQuery(page),
    }),

  stopBroadcast: (broadcastId: string) =>
    api.patch<void>(`/v1/admin/notifications/broadcasts/${broadcastId}/stop`),
};
