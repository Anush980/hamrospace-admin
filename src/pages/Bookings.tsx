import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Banknote, CalendarCheck, Clock, Search, UserRound } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { bookingsApi, type AdminSettlement } from '@/api/bookings';
import { Badge, BookingStatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Input, Select } from '@/components/ui/Fields';
import { DetailRow, PageHeader } from '@/components/ui/Misc';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States';
import { Pagination } from '@/components/ui/Pagination';
import { Segmented } from '@/components/ui/Segmented';
import { useToast } from '@/context/ToastContext';
import type { BookingFeeStatus, BookingStatus } from '@/types/api';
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
  const [refundTarget, setRefundTarget] = useState<{ id: string; title: string; guest: string; amount?: number | null } | null>(null);
  const [settlementFilter, setSettlementFilter] = useState<'pending' | 'all'>('pending');
  const [settlementPage, setSettlementPage] = useState(0);
  const [transferTarget, setTransferTarget] = useState<{ settlement: AdminSettlement; kind: 'guest' | 'host' } | null>(null);
  const [listPage, setListPage] = useState(0);
  const [listKeyword, setListKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [feeFilter, setFeeFilter] = useState('');
  const [params] = useSearchParams();
  const userId = params.get('userId') || '';
  const [userMatch, setUserMatch] = useState<'EITHER' | 'GUEST' | 'HOST'>('EITHER');
  const [createdFrom, setCreatedFrom] = useState('');
  const [createdTo, setCreatedTo] = useState('');

  const adminList = useQuery({
    queryKey: ['bookings', 'admin-list', listPage, listKeyword, statusFilter, feeFilter, userId, userMatch, createdFrom, createdTo],
    queryFn: () =>
      bookingsApi.adminList(
        {
          keyword: listKeyword.trim() || undefined,
          bookingStatus: (statusFilter || undefined) as BookingStatus | undefined,
          bookingFeeStatus: (feeFilter || undefined) as BookingFeeStatus | undefined,
          userId: userId || undefined,
          userMatch: userId ? userMatch : undefined,
          createdFrom: createdFrom || undefined,
          createdTo: createdTo || undefined,
        },
        { page: listPage, size: 10 },
      ),
    placeholderData: (p) => p,
  });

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
      toast.success('Refund recorded in the backend. Remember to send the money manually and mark the transfer.');
      setRefundTarget(null);
      qc.invalidateQueries({ queryKey: ['bookings'] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const settlements = useQuery({
    queryKey: ['bookings', 'settlements', settlementFilter, settlementPage],
    queryFn: () => bookingsApi.settlements(settlementFilter === 'pending', { page: settlementPage, size: 10 }),
    placeholderData: (p) => p,
  });

  const transfer = useMutation({
    mutationFn: ({ s, kind }: { s: AdminSettlement; kind: 'guest' | 'host' }) =>
      kind === 'guest' ? bookingsApi.markGuestRefundTransferred(s.bookingId) : bookingsApi.markHostPayoutTransferred(s.bookingId),
    onSuccess: (_, vars) => {
      toast.success(vars.kind === 'guest' ? 'Guest refund transfer recorded.' : 'Host payout transfer recorded.');
      setTransferTarget(null);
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

      <Card className="mt-6">
        <CardHeader title="All bookings" subtitle="Search by listing, guest or email and filter by status or payment." />
        <div className="flex flex-wrap gap-3 border-b border-line p-4">
          <Input
            value={listKeyword}
            onChange={(e) => {
              setListKeyword(e.target.value);
              setListPage(0);
            }}
            placeholder="Search listing, guest or email"
            aria-label="Search bookings"
            className="min-w-[220px] flex-1"
          />
          <Select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setListPage(0);
            }}
            aria-label="Booking status"
            className="w-auto"
          >
            <option value="">Any status</option>
            {['REQUESTED', 'ACCEPTED', 'CONFIRMED', 'CHECKED_IN', 'COMPLETED', 'CANCELLED', 'REJECTED', 'EXPIRED', 'NO_SHOW'].map((s) => (
              <option key={s} value={s}>{humanize(s)}</option>
            ))}
          </Select>
          <Select
            value={feeFilter}
            onChange={(e) => {
              setFeeFilter(e.target.value);
              setListPage(0);
            }}
            aria-label="Fee status"
            className="w-auto"
          >
            <option value="">Any fee status</option>
            {['PENDING', 'PAID', 'NOT_REQUIRED', 'REFUND_PENDING', 'REFUNDED', 'FORFEITED'].map((s) => (
              <option key={s} value={s}>{humanize(s)}</option>
            ))}
          </Select>
          <Input
            type="date"
            value={createdFrom}
            onChange={(e) => {
              setCreatedFrom(e.target.value);
              setListPage(0);
            }}
            aria-label="Requested from date"
            title="Bookings created from this date (Nepal time)"
            className="w-auto"
          />
          <Input
            type="date"
            value={createdTo}
            onChange={(e) => {
              setCreatedTo(e.target.value);
              setListPage(0);
            }}
            aria-label="Requested to date"
            title="Bookings created up to this date (Nepal time)"
            className="w-auto"
          />
          {userId && (
            <Select
              value={userMatch}
              onChange={(e) => {
                setUserMatch(e.target.value as 'EITHER' | 'GUEST' | 'HOST');
                setListPage(0);
              }}
              aria-label="Match user as guest or host"
              className="w-auto"
            >
              <option value="EITHER">Guest or host</option>
              <option value="GUEST">Guest only</option>
              <option value="HOST">Host only</option>
            </Select>
          )}
        </div>
        <p className="border-b border-line px-4 pb-3 text-[11px] text-muted">
          Date filters use the booking request date (createdAt) in Nepal time. End date is inclusive.
        </p>
        {userId && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-subtle px-4 py-2 text-xs">
            <span className="font-semibold text-ink">Filtered to user <code className="font-mono">{userId}</code></span>
            <Link to="/bookings" className="font-semibold text-accent hover:underline">Clear user filter</Link>
          </div>
        )}
        {adminList.isLoading ? (
          <div className="space-y-2 p-4">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-14" />)}</div>
        ) : adminList.isError ? (
          <ErrorState error={adminList.error} onRetry={() => adminList.refetch()} />
        ) : adminList.data && adminList.data.content.length > 0 ? (
          <>
            <div className="divide-y divide-line">
              {adminList.data.content.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => {
                    setInput(b.id);
                    setId(b.id);
                  }}
                  className="flex w-full flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-left hover:bg-subtle"
                >
                  <div className="min-w-[200px] flex-1">
                    <p className="truncate text-sm font-bold text-ink">{b.listingTitle || 'Booking'}</p>
                    <p className="truncate text-xs text-muted">
                      {b.guestName || 'Guest'} · {b.hostName || 'Host'}
                    </p>
                  </div>
                  <div className="text-xs text-muted">{formatDate(b.moveInDate)}</div>
                  <div className="flex flex-wrap gap-1.5">
                    <BookingStatusBadge status={b.status} />
                    <Badge tone={b.bookingFeeStatus === 'PAID' ? 'success' : b.bookingFeeStatus === 'PENDING' ? 'warn' : 'neutral'}>
                      {humanize(b.bookingFeeStatus).toLowerCase()}
                    </Badge>
                  </div>
                  <div className="text-right text-sm font-semibold text-ink">{formatRs(b.bookingFeeAmount)}</div>
                </button>
              ))}
            </div>
            <Pagination data={adminList.data} onPage={setListPage} />
          </>
        ) : (
          <EmptyState icon={CalendarCheck} title="No bookings found" message="Try another status, fee status or search." />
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
                    disabled={processRefund.isPending}
                    onClick={() => setRefundTarget({ id: r.id, title: r.listingTitle, guest: r.guestName || r.guestEmail || r.guestId, amount: r.refundAmount })}
                  >
                    Record refund
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="mt-6">
        <CardHeader
          title="Refunds & host payouts"
          subtitle="Record manual Khalti/bank transfers after you have actually sent the money. Marking a transfer only updates the booking record; it does not send money."
        />
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
          <Segmented<'pending' | 'all'>
            label="Settlement filter"
            value={settlementFilter}
            onChange={(v) => { setSettlementFilter(v); setSettlementPage(0); }}
            options={[
              { value: 'pending', label: 'Pending only' },
              { value: 'all', label: 'All settlements' },
            ]}
          />
        </div>
        {settlements.isLoading ? (
          <div className="space-y-2 p-4">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
        ) : settlements.isError ? (
          <ErrorState error={settlements.error} onRetry={() => settlements.refetch()} />
        ) : !settlements.data || settlements.data.content.length === 0 ? (
          <div className="p-5 text-sm text-muted">No settlements to review.</div>
        ) : (
          <>
            <div className="divide-y divide-line">
              {settlements.data.content.map((s) => (
                <div key={s.bookingId} className="space-y-3 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-ink">{s.listingTitle}</p>
                      <p className="text-xs text-muted">Booking {s.bookingId} · {humanize(s.bookingStatus)} · {humanize(s.bookingFeeStatus)}</p>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      <Badge tone={s.guestRefundStatus === 'TRANSFERRED' ? 'success' : 'warn'}>Guest refund: {humanize(s.guestRefundStatus ?? 'NONE')}</Badge>
                      <Badge tone={s.hostPayoutStatus === 'TRANSFERRED' ? 'success' : 'warn'}>Host payout: {humanize(s.hostPayoutStatus ?? 'NONE')}</Badge>
                    </div>
                  </div>
                  <div className="grid gap-3 md:grid-cols-2">
                    <div className="rounded-xl border border-line bg-subtle p-3 text-sm">
                      <p className="text-xs font-bold uppercase tracking-wide text-muted">Guest refund</p>
                      <p className="mt-1 font-bold text-ink">{formatRs(s.guestRefundAmount)} → {s.guestName || 'Guest'} ({s.guestEmail || s.guestPhone || 'no contact'})</p>
                      <p className="mt-1 text-xs text-muted">Paid: {formatRs(s.paidAmount)}</p>
                      {s.guestRefundStatus === 'PENDING' && (
                        <Button size="sm" className="mt-2" icon={Banknote} disabled={transfer.isPending} loading={transfer.isPending && transferTarget?.kind === 'guest' && transferTarget?.settlement.bookingId === s.bookingId} onClick={() => setTransferTarget({ settlement: s, kind: 'guest' })}>
                          Mark refund transferred
                        </Button>
                      )}
                    </div>
                    <div className="rounded-xl border border-line bg-subtle p-3 text-sm">
                      <p className="text-xs font-bold uppercase tracking-wide text-muted">Host payout</p>
                      <p className="mt-1 font-bold text-ink">{formatRs(s.hostPayoutAmount)} → {s.hostName || 'Host'} ({s.hostPayoutKhaltiNumber || s.hostPhone || s.hostPayoutAccountDetails || 'no payout details'})</p>
                      {s.hostPayoutStatus === 'PENDING' && (
                        <Button size="sm" className="mt-2" icon={Banknote} disabled={transfer.isPending} loading={transfer.isPending && transferTarget?.kind === 'host' && transferTarget?.settlement.bookingId === s.bookingId} onClick={() => setTransferTarget({ settlement: s, kind: 'host' })}>
                          Mark payout transferred
                        </Button>
                      )}
                    </div>
                  </div>
                  {s.settlementRule && <p className="text-xs text-muted">Rule: {s.settlementRule}{s.settlementNote ? ` · ${s.settlementNote}` : ''}</p>}
                </div>
              ))}
            </div>
            <Pagination data={settlements.data} onPage={setSettlementPage} />
          </>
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

      <ConfirmDialog
        open={!!refundTarget}
        title="Record this refund?"
        message={
          refundTarget ? (
            <div className="space-y-2">
              <p><strong>{formatRs(refundTarget.amount)}</strong> will be recorded as refundable to <strong>{refundTarget.guest}</strong> for “{refundTarget.title}”.</p>
              <p className="text-muted">This calculates and records the refund in the backend. It does <strong>not</strong> send money. Send the refund manually in Khalti/bank, then mark the transfer below.</p>
            </div>
          ) : ''
        }
        confirmLabel="Record refund"
        loading={processRefund.isPending}
        onConfirm={() => refundTarget && processRefund.mutate(refundTarget.id)}
        onClose={() => setRefundTarget(null)}
      />

      <ConfirmDialog
        open={!!transferTarget}
        tone="success"
        title={transferTarget?.kind === 'guest' ? 'Mark guest refund as transferred?' : 'Mark host payout as transferred?'}
        message={
          transferTarget ? (
            <div className="space-y-2">
              {transferTarget.kind === 'guest' ? (
                <p><strong>{formatRs(transferTarget.settlement.guestRefundAmount)}</strong> to <strong>{transferTarget.settlement.guestName || 'Guest'}</strong> ({transferTarget.settlement.guestEmail || transferTarget.settlement.guestPhone || 'no contact'}).</p>
              ) : (
                <p><strong>{formatRs(transferTarget.settlement.hostPayoutAmount)}</strong> to <strong>{transferTarget.settlement.hostName || 'Host'}</strong> ({transferTarget.settlement.hostPayoutKhaltiNumber || transferTarget.settlement.hostPhone || transferTarget.settlement.hostPayoutAccountDetails || 'no payout details'}).</p>
              )}
              <p className="text-muted">Only continue after you have actually sent this money. This button only records the transfer status; it does not move money.</p>
            </div>
          ) : ''
        }
        confirmLabel="Yes, transfer recorded"
        loading={transfer.isPending}
        onConfirm={() => transferTarget && transfer.mutate({ s: transferTarget.settlement, kind: transferTarget.kind })}
        onClose={() => { if (!transfer.isPending) setTransferTarget(null); }}
      />
    </>
  );
}
