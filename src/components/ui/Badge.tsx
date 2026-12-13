import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { humanize } from '@/lib/format';
import type { BookingStatus, ListingStatus, UserStatus } from '@/types/api';

export type Tone = 'neutral' | 'success' | 'warn' | 'danger' | 'info' | 'brand';

const tones: Record<Tone, string> = {
  neutral: 'bg-subtle text-body',
  success: 'bg-success-soft text-success',
  warn: 'bg-warn-soft text-warn',
  danger: 'bg-danger-soft text-danger',
  info: 'bg-info-soft text-info',
  brand: 'bg-brand-soft text-brand-soft-ink',
};

export function Badge({ tone = 'neutral', children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold', tones[tone], className)}>
      {children}
    </span>
  );
}


const listingTone: Record<ListingStatus, Tone> = { ACTIVE: 'success', PENDING: 'warn', RENTED: 'info', REJECTED: 'danger' };
export const ListingStatusBadge = ({ status }: { status: ListingStatus }) => <Badge tone={listingTone[status] ?? 'neutral'}>{humanize(status)}</Badge>;

const userTone: Record<UserStatus, Tone> = { ACTIVE: 'success', SUSPENDED: 'warn', BLOCKED: 'danger' };
export const UserStatusBadge = ({ status }: { status: UserStatus }) => <Badge tone={userTone[status] ?? 'neutral'}>{humanize(status)}</Badge>;

const bookingTone: Record<BookingStatus, Tone> = {
  REQUESTED: 'warn',
  PENDING: 'warn',
  ACCEPTED: 'info',
  PAID: 'success',
  CONFIRMED: 'success',
  CHECKED_IN: 'success',
  COMPLETED: 'success',
  REJECTED: 'danger',
  EXPIRED: 'danger',
  CANCELLED: 'danger',
  NO_SHOW: 'danger',
};
export const BookingStatusBadge = ({ status }: { status: BookingStatus }) => <Badge tone={bookingTone[status] ?? 'neutral'}>{humanize(status)}</Badge>;
