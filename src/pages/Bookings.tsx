import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Banknote, CalendarCheck, Clock, Search, UserRound } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { bookingsApi } from '@/api/bookings';
import { Badge, BookingStatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Input } from '@/components/ui/Fields';
import { DetailRow, PageHeader } from '@/components/ui/Misc';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States';
import { useToast } from '@/context/ToastContext';
import { formatDate, formatDateTime, formatRs, humanize } from '@/lib/format';

interface Recent {
  id: string;
  title: string;
  at: number;
}
const KEY = 'hs-recent-bookings';
const loadRecent = (): Recent[] => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '[]');
  } catch {
    return [];
  }
};

export default function Bookings() {
  const toast = useToast();
  const qc = useQueryClient();
  const [input, setInput] = useState('');
  const [id, setId] = useState<string | null>(null);
  const [recent, setRecent] = useState<Recent[]>(loadRecent);
  const [confirming, setConfirming] = useState(false);

  const q = useQuery({
    queryKey: ['bookings', 'detail', id],
    queryFn: () => bookingsApi.get(id!),
    enabled: !!id,
    retry: false,
  });

  // Remember successful lookups so they can be reopened quickly.
  useEffect(() => {
    const b = q.data;
    if (!b) return;
    setRecent((prev) => {
      const next: Recent[] = [{ id: b.id, title: b.listingTitle, at: Date.now() }, ...prev.filter((r) => r.id !== b.id)].slice(0, 8);
      localStorage.setItem(KEY, JSON.stringify(next));
      return next;
    });
  }, [q.data]);

  const refunds = useQuery({
    queryKey: ['bookings', 'refunds'],
    queryFn: () => bookingsApi.refundRequests({ page: 0, size: 20 }),
  });

  const processRefund = useMutation({
    mutationFn: (bookingId: string) => bookingsApi.processRefund(bookingId),
    onSuccess: () => {
      toast.success('Refund marked as processed.');
      qc.invalidateQueries({ queryKey: ['bookings'] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const markPaid = useMutation({
    mutationFn: () => bookingsApi.markFeePaid(id!),
    onSuccess: () => {
      toast.success('Booking fee marked as paid.');
      setConfirming(false);
      qc.invalidateQueries({ queryKey: ['bookings'] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  function lookup(e: FormEvent) {
    e.preventDefault();
    const v = input.trim();
    if (v) setId(v);
  }

  const b = q.data;

  return (
    <>
      <PageHeader title="Bookings" subtitle="Look up any booking by its ID to check what happened and settle payments." />

      <Card>
        <form onSubmit={lookup} className="flex flex-wrap items-center gap-3 p-4">
          <div className="relative min-w-[260px] flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Paste a booking ID" className="pl-10 font-mono" aria-label="Booking ID" />
          </div>
          <Button type="submit" disabled={!input.trim()} loading={q.isFetching}>
            Look up
          </Button>
        </form>
        {recent.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-t border-line px-4 py-3">
            <span className="text-xs font-semibold text-muted">Recent</span>
            {recent.map((r) => (
              <button
                key={r.id}
                onClick={() => {
                  setInput(r.id);
                  setId(r.id);
                }}
                className="max-w-[220px] truncate rounded-full border border-edge bg-surface px-3 py-1 text-xs font-semibold text-ink hover:bg-subtle"
                title={r.id}
              >
                {r.title || r.id}
              </button>
            ))}
          </div>
        )}
      </Card>

      <div className="mt-6">
        {!id ? (
          <Card>
            <EmptyState
              icon={CalendarCheck}
              title="Find a booking"
              message="The API has no list of all bookings for admins yet, so paste a booking ID (from a support request, an email or the app) to open it."
            />
          </Card>
        ) : q.isLoading ? (
          <Skeleton className="h-72" />
        ) : q.isError ? (
          <Card>
            <ErrorState error={q.error} onRetry={() => q.refetch()} />
          </Card>
        ) : b ? (
          <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
            <div className="space-y-6">
              <Card>
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line p-5">
                  <div className="min-w-0">
                    <div className="flex flex-wrap gap-2">
                      <BookingStatusBadge status={b.status} />
                      <Badge tone={b.bookingFeeStatus === 'PAID' ? 'success' : b.bookingFeeStatus === 'PENDING' ? 'warn' : 'danger'}>Fee {humanize(b.bookingFeeStatus).toLowerCase()}</Badge>
                    </div>
                    <h2 className="mt-2 text-xl font-extrabold tracking-tight text-ink">{b.listingTitle}</h2>
                    {b.listingAddress && <p className="mt-0.5 text-sm text-muted">{b.listingAddress}</p>}
                  </div>
                  <Link to={`/listings/${b.listingId}`} className="text-sm font-semibold text-accent hover:underline">
                    Open listing
                  </Link>
                </div>
                <dl className="grid gap-x-8 px-5 py-2 md:grid-cols-2">
                  <div>
                    <DetailRow label="Move-in">{formatDate(b.moveInDate)}</DetailRow>
                    <DetailRow label="Guests">{b.numberOfGuests ?? '-'}</DetailRow>
                    <DetailRow label="Nights">{b.numberOfNights ?? '-'}</DetailRow>
                    <DetailRow label="House rules accepted">{b.houseRulesAccepted == null ? '-' : b.houseRulesAccepted ? 'Yes' : 'No'}</DetailRow>
                  </div>
                  <div>
                    <DetailRow label="Requested">{formatDateTime(b.createdAt)}</DetailRow>
                    <DetailRow label="Accepted">{formatDateTime(b.acceptedAt)}</DetailRow>
                    <DetailRow label="Payment due">{formatDateTime(b.paymentDueAt)}</DetailRow>
                    <DetailRow label="Fee paid">{formatDateTime(b.bookingFeePaidAt)}</DetailRow>
                    <DetailRow label="Checked in">{formatDateTime(b.checkedInAt)}</DetailRow>
                  </div>
                </dl>
                {(b.notes || b.cancellationReason) && (
                  <div className="space-y-3 border-t border-line p-5 text-sm">
                    {b.notes && (
                      <p>
                        <span className="font-bold text-ink">Guest note: </span>
                        {b.notes}
                      </p>
                    )}
                    {b.cancellationReason && (
                      <p>
                        <span className="font-bold text-danger">Cancellation reason: </span>
                        {b.cancellationReason} {b.cancelledAt && <span className="text-muted">({formatDateTime(b.cancelledAt)})</span>}
                      </p>
                    )}
                  </div>
                )}
              </Card>

              <div className="grid gap-6 md:grid-cols-2">
                <Card>
                  <CardHeader title="Guest" />
                  <div className="flex items-center gap-3 px-5 py-4">
                    <UserRound className="h-5 w-5 text-muted" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-ink">{b.guestName || 'Guest'}</p>
                      <p className="truncate text-xs text-muted">{b.guestEmail}</p>
                    </div>
                    <Link to={`/users?user=${b.guestId}`} className="text-xs font-semibold text-accent hover:underline">
                      View
                    </Link>
                  </div>
                </Card>
                <Card>
                  <CardHeader title="Host" />
                  <div className="flex items-center gap-3 px-5 py-4">
                    <UserRound className="h-5 w-5 text-muted" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-ink">{b.ownerName || 'Host'}</p>
                      <p className="truncate text-xs text-muted">{b.ownerPhone || 'Phone not shared yet'}</p>
                    </div>
                  </div>
                </Card>
              </div>
            </div>

            <div className="space-y-6 xl:sticky xl:top-24 xl:self-start">
              <Card>
                <CardHeader title="Money" />
                <dl className="px-5 py-1">
                  <DetailRow label="Total price">{formatRs(b.totalPrice)}</DetailRow>
                  <DetailRow label="Booking fee">{formatRs(b.bookingFeeAmount)}</DetailRow>
                  <DetailRow label="Platform fee">{formatRs(b.platformFeeAmount)}</DetailRow>
                  <DetailRow label="Owner credit">{formatRs(b.ownerCreditAmount)}</DetailRow>
                  <DetailRow label="Due at check-in">{formatRs(b.amountDueAtCheckIn)}</DetailRow>
                  <DetailRow label="Refund">{formatRs(b.refundAmount)}</DetailRow>
                  <DetailRow label="Payment method">{b.paymentMethod ? humanize(b.paymentMethod) : '-'}</DetailRow>
                </dl>
              </Card>
              {b.bookingFeeStatus === 'PENDING' && (
                <Card>
                  <CardHeader title="Settle payment" subtitle="For example after a confirmed bank transfer" />
                  <div className="p-5">
                    <Button className="w-full" icon={Banknote} onClick={() => setConfirming(true)}>
                      Mark booking fee as paid
                    </Button>
                    <p className="mt-3 flex gap-2 text-xs text-muted">
                      <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      Only use this when you have verified the money arrived. Khalti and eSewa payments are confirmed automatically.
                    </p>
                  </div>
                </Card>
              )}
            </div>
          </div>
        ) : null}
      </div>

      <Card className="mt-6">
        <CardHeader title="Pending refund requests" subtitle="Cancelled bookings awaiting refund processing." />
        {refunds.isLoading ? (
          <div className="space-y-2 p-4">{Array.from({ length: 2 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
        ) : !refunds.data || refunds.data.content.length === 0 ? (
          <div className="p-5 text-sm text-muted">No pending refund requests.</div>
        ) : (
          <div className="divide-y divide-line">
            {refunds.data.content.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div>
                  <div className="font-semibold text-ink">{r.listingTitle}</div>
                  <div className="text-xs text-muted">
                    {r.guestName || r.guestEmail || r.id} · Refund: {formatRs(r.refundAmount)}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="secondary" onClick={() => setId(r.id)}>
                    Inspect
                  </Button>
                  <Button
                    size="sm"
                    icon={Banknote}
                    loading={processRefund.isPending}
                    onClick={() => processRefund.mutate(r.id)}
                  >
                    Process refund
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <ConfirmDialog
        open={confirming}
        tone="success"
        title="Mark the booking fee as paid?"
        message="The booking will move forward and the guest will get the exact address. This cannot be undone from here."
        confirmLabel="Mark as paid"
        loading={markPaid.isPending}
        onConfirm={() => markPaid.mutate()}
        onClose={() => setConfirming(false)}
      />
    </>
  );
}
