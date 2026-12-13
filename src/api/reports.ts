import { api, pageQuery } from '@/lib/api';
import type { Page, PageParams } from '@/types/api';

export type ReportStatus = 'OPEN' | 'REVIEWED' | 'RESOLVED' | 'DISMISSED';

export interface ReportedListingSummary {
  listingId: string;
  listingTitle: string;
  listingAddress?: string | null;
  listingStatus?: string | null;
  verified: boolean;
  active: boolean;
  coverImageUrl?: string | null;
  reportCount: number;
  openReportCount: number;
  latestReportedAt?: string | null;
}

export interface ListingReportItem {
  id: string;
  listingId: string;
  listingTitle: string;
  reporterId: string;
  reporterName?: string | null;
  reporterEmail?: string | null;
  reason: string;
  message?: string | null;
  status: ReportStatus;
  createdAt: string;
}

export interface AppReportTopicSummary {
  topic: string;
  reportCount: number;
  openReportCount: number;
  latestReportedAt?: string | null;
}

export interface AppReportItem {
  id: string;
  reporterId: string;
  reporterName?: string | null;
  reporterEmail?: string | null;
  topic: string;
  message?: string | null;
  platform?: string | null;
  appVersion?: string | null;
  status: ReportStatus;
  createdAt: string;
}

export const reportsApi = {
  listingSummaries: (page: PageParams) =>
    api.get<Page<ReportedListingSummary>>('/v1/admin/listings/reports/summary', pageQuery(page)),

  listingReports: (
    filter: { listingId?: string; status?: ReportStatus; reason?: string },
    page: PageParams,
  ) =>
    api.get<Page<ListingReportItem>>('/v1/admin/listings/reports', {
      ...filter,
      ...pageQuery(page),
    }),

  updateListingReportStatus: (reportId: string, status: ReportStatus) =>
    api.patch<ListingReportItem>(`/v1/admin/listings/reports/${reportId}/status`, { status }),

  appSummaries: (page: PageParams) =>
    api.get<Page<AppReportTopicSummary>>('/v1/admin/reports/app/summary', pageQuery(page)),

  appReports: (filter: { topic?: string; status?: ReportStatus }, page: PageParams) =>
    api.get<Page<AppReportItem>>('/v1/admin/reports/app', {
      ...filter,
      ...pageQuery(page),
    }),

  updateAppReportStatus: (reportId: string, status: ReportStatus) =>
    api.patch<AppReportItem>(`/v1/admin/reports/app/${reportId}/status`, { status }),
};
