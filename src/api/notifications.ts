import { api, pageQuery } from '@/lib/api';
import type { Page, PageParams } from '@/types/api';

export type BroadcastType = 'PROMOTION' | 'ANNOUNCEMENT';
export type BroadcastAudience = 'ALL_USERS' | 'SINGLE_USER';
export type NotificationRecurrence = 'NONE' | 'DAILY' | 'WEEKLY';

export interface PromotionalNotificationInput {
  title: string;
  message: string;
  type: BroadcastType;
  audience: BroadcastAudience;
  recipientId?: string | null;
  scheduledAt?: string | null;
  recurrence?: NotificationRecurrence;
}

export interface AdminBroadcastItem {
  broadcastId: string;
  type: string;
  title: string;
  message: string;
  status: 'PENDING' | 'SCHEDULED' | 'SENT' | 'STOPPED' | 'FAILED' | string;
  recurrence?: NotificationRecurrence | string | null;
  recipientCount?: number;
  scheduledAt?: string | null;
  sentAt?: string | null;
  createdAt?: string | null;
}

export const notificationsApi = {
  sendPromotional: (body: PromotionalNotificationInput) =>
    api.post<number>('/v1/admin/notifications/promotional', body),

  broadcasts: (status: string | undefined, page: PageParams) =>
    api.get<Page<AdminBroadcastItem>>('/v1/admin/notifications/broadcasts', {
      status: status || undefined,
      ...pageQuery(page),
    }),

  stopBroadcast: (broadcastId: string) =>
    api.patch<void>(`/v1/admin/notifications/broadcasts/${broadcastId}/stop`),
};
