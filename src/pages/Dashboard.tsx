import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, Check, ClipboardCheck, EyeOff, MessageSquareText, Sparkles, Users, X } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { amenitiesApi } from '@/api/amenities';
import { listingsApi } from '@/api/listings';
import { reviewsApi } from '@/api/reviews';
import { usersApi } from '@/api/users';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Card, CardHeader } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Avatar, PageHeader, StatCard, Stars } from '@/components/ui/Misc';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States';
import { useToast } from '@/context/ToastContext';
import { formatRs, relativeTime } from '@/lib/format';
import { useState } from 'react';
import type { ListingStatus, UserStatus } from '@/types/api';

/** Count by asking for a 1-item page and reading totalElements. */
function useCount<T extends { totalElements: number }>(key: unknown[], fn: () => Promise<T>) {
  return useQuery({ queryKey: ['count', ...key], queryFn: fn, select: (p) => p.totalElements, staleTime: 30_000 });
}

const LISTING_COLORS: Record<ListingStatus, string> = { ACTIVE: '#0E8F5B', PENDING: '#D97706', RENTED: '#2563EB', REJECTED: '#C8102E' };
const USER_COLORS: Record<UserStatus, string> = { ACTIVE: '#0E8F5B', SUSPENDED: '#D97706', BLOCKED: '#C8102E' };

const tooltipStyle = {
  background: 'rgb(var(--surface))',
  border: '1px solid rgb(var(--line))',
  borderRadius: 12,
  color: 'rgb(var(--ink))',
  fontSize: 12,
};

export default function Dashboard() {
  const navigate = useNavigate();
  const toast = useToast();
  const qc = useQueryClient();

  const usersTotal = useCount(['users', 'all'], () => usersApi.list({}, { size: 1 }));
  const usersActive = useCount(['users', 'ACTIVE'], () => usersApi.list({ status: 'ACTIVE' }, { size: 1 }));
  const usersSuspended = useCount(['users', 'SUSPENDED'], () => usersApi.list({ status: 'SUSPENDED' }, { size: 1 }));
  const usersBlocked = useCount(['users', 'BLOCKED'], () => usersApi.list({ status: 'BLOCKED' }, { size: 1 }));
  const admins = useCount(['users', 'ADMIN'], () => usersApi.list({ role: 'ADMIN' }, { size: 1 }));

  const lActive = useCount(['listings', 'ACTIVE'], () => listingsApi.list({ status: 'ACTIVE' }, { size: 1 }));
  const lPending = useCount(['listings', 'PENDING'], () => listingsApi.list({ status: 'PENDING' }, { size: 1 }));
  const lRented = useCount(['listings', 'RENTED'], () => listingsApi.list({ status: 'RENTED' }, { size: 1 }));
  const lRejected = useCount(['listings', 'REJECTED'], () => listingsApi.list({ status: 'REJECTED' }, { size: 1 }));

  const reviewsTotal = useCount(['reviews', 'all'], () => reviewsApi.list({}, { size: 1 }));
  const reviewsHidden = useCount(['reviews', 'hidden'], () => reviewsApi.list({ hidden: true }, { size: 1 }));
  const amenitiesTotal = useCount(['amenities'], () => amenitiesApi.list({}, { size: 1 }));

  const pendingListings = useQuery({ queryKey: ['listings', 'list', { status: 'PENDING' }, 'dash'], queryFn: () => listingsApi.list({ status: 'PENDING' }, { size: 5, sortBy: 'createdAt', sortDirection: 'ASC' }) });
  const newestUsers = useQuery({ queryKey: ['users', 'list', 'dash'], queryFn: () => usersApi.list({}, { size: 5, sortBy: 'createdAt', sortDirection: 'DESC' }) });
  const latestReviews = useQuery({ queryKey: ['reviews', 'list', 'dash'], queryFn: () => reviewsApi.list({}, { size: 4, sortBy: 'createdAt', sortDirection: 'DESC' }) });

  const [rejecting, setRejecting] = useState<string | null>(null);

  const decide = useMutation({
    mutationFn: ({ id, status, reason }: { id: string; status: ListingStatus; reason?: string }) => listingsApi.setStatus(id, status, reason),
    onSuccess: (_d, v) => {
      toast.success(v.status === 'ACTIVE' ? 'Listing approved.' : 'Listing rejected.');
      qc.invalidateQueries({ queryKey: ['listings'] });
      qc.invalidateQueries({ queryKey: ['count', 'listings'] });
      setRejecting(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const listingData = [
    { name: 'Active', key: 'ACTIVE' as const, value: lActive.data ?? 0 },
    { name: 'Pending', key: 'PENDING' as const, value: lPending.data ?? 0 },
    { name: 'Rented', key: 'RENTED' as const, value: lRented.data ?? 0 },
    { name: 'Rejected', key: 'REJECTED' as const, value: lRejected.data ?? 0 },
  ];
  const listingTotal = listingData.reduce((a, b) => a + b.value, 0);
  const userData = [
    { name: 'Active', key: 'ACTIVE' as const, value: usersActive.data ?? 0 },
    { name: 'Suspended', key: 'SUSPENDED' as const, value: usersSuspended.data ?? 0 },
    { name: 'Blocked', key: 'BLOCKED' as const, value: usersBlocked.data ?? 0 },
  ];

  return (
    <>
      <PageHeader title="Dashboard" subtitle="A live overview of HamroSpace. Counts come straight from the API." />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="Users" value={usersTotal.data} icon={Users} loading={usersTotal.isLoading} hint={admins.data !== undefined ? `${admins.data} admin${admins.data === 1 ? '' : 's'}` : undefined} onClick={() => navigate('/users')} />
        <StatCard label="Listings" value={listingTotal} icon={Building2} tone="info" loading={lActive.isLoading} hint={`${lActive.data ?? 0} live`} onClick={() => navigate('/listings')} />
        <StatCard label="Needs review" value={lPending.data} icon={ClipboardCheck} tone="warn" loading={lPending.isLoading} hint="Pending listings" onClick={() => navigate('/listings?status=PENDING')} />
        <StatCard label="Hidden reviews" value={reviewsHidden.data} icon={EyeOff} tone="danger" loading={reviewsHidden.isLoading} hint={reviewsTotal.data !== undefined ? `of ${reviewsTotal.data} total` : undefined} onClick={() => navigate('/reviews')} />
        <StatCard label="Amenities" value={amenitiesTotal.data} icon={Sparkles} tone="success" loading={amenitiesTotal.isLoading} onClick={() => navigate('/amenities')} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Listings by status" subtitle="Where every listing is in the review process" />
          <div className="h-72 p-4">
            {listingTotal === 0 && !lActive.isLoading ? (
              <EmptyState icon={Building2} title="No listings yet" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={listingData} dataKey="value" nameKey="name" innerRadius={62} outerRadius={96} paddingAngle={3} stroke="none">
                    {listingData.map((d) => (
                      <Cell key={d.key} fill={LISTING_COLORS[d.key]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>
        <Card>
          <CardHeader title="Users by status" subtitle="Account health across the platform" />
          <div className="h-72 p-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={userData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--line))" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: 'rgb(var(--muted))', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: 'rgb(var(--muted))', fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'rgb(var(--subtle))' }} />
                <Bar dataKey="value" radius={[8, 8, 0, 0]} maxBarSize={64}>
                  {userData.map((d) => (
                    <Cell key={d.key} fill={USER_COLORS[d.key]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader
            title="Waiting for review"
            subtitle="Oldest first. Approve to publish, or reject with a reason the host will see."
            action={
              <Link to="/listings?status=PENDING" className="text-xs font-semibold text-accent hover:underline">
                View all
              </Link>
            }
          />
          {pendingListings.isLoading ? (
            <div className="space-y-3 p-5">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-14" />
              ))}
            </div>
          ) : pendingListings.isError ? (
            <ErrorState error={pendingListings.error} onRetry={() => pendingListings.refetch()} />
          ) : pendingListings.data!.content.length === 0 ? (
            <EmptyState icon={ClipboardCheck} title="All caught up" message="No listings are waiting for review." />
          ) : (
            <ul className="divide-y divide-line">
              {pendingListings.data!.content.map((l) => (
                <li key={l.id} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
                  <Link to={`/listings/${l.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                    {l.coverImageUrl ? (
                      <img src={l.coverImageUrl} alt="" className="h-12 w-16 shrink-0 rounded-lg object-cover" />
                    ) : (
                      <span className="flex h-12 w-16 shrink-0 items-center justify-center rounded-lg bg-subtle text-muted">
                        <Building2 className="h-5 w-5" />
                      </span>
                    )}
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-bold text-ink">{l.title}</span>
                      <span className="block truncate text-xs text-muted">
                        {l.area || l.address} &middot; {formatRs(l.rent)}
                      </span>
                    </span>
                  </Link>
                  <div className="flex gap-2">
                    <Button size="sm" variant="success" icon={Check} loading={decide.isPending && decide.variables?.id === l.id && decide.variables.status === 'ACTIVE'} onClick={() => decide.mutate({ id: l.id, status: 'ACTIVE' })}>
                      Approve
                    </Button>
                    <Button size="sm" variant="secondary" icon={X} onClick={() => setRejecting(l.id)}>
                      Reject
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader title="Newest users" action={<Link to="/users" className="text-xs font-semibold text-accent hover:underline">View all</Link>} />
          {newestUsers.isLoading ? (
            <div className="space-y-3 p-5">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-10" />
              ))}
            </div>
          ) : newestUsers.isError ? (
            <ErrorState error={newestUsers.error} onRetry={() => newestUsers.refetch()} />
          ) : (
            <ul className="divide-y divide-line">
              {newestUsers.data!.content.map((u) => (
                <li key={u.id}>
                  <Link to={`/users?user=${u.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-subtle">
                    <Avatar name={u.fullName || u.email} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-ink">{u.fullName || u.email}</span>
                      <span className="block truncate text-xs text-muted">{u.createdAt ? `Joined ${relativeTime(u.createdAt)}` : u.email}</span>
                    </span>
                    {!u.emailVerified && <Badge tone="warn">Unverified</Badge>}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader title="Latest reviews" action={<Link to="/reviews" className="text-xs font-semibold text-accent hover:underline">Moderate</Link>} />
        {latestReviews.isLoading ? (
          <div className="p-5">
            <Skeleton className="h-16" />
          </div>
        ) : latestReviews.isError ? (
          <ErrorState error={latestReviews.error} onRetry={() => latestReviews.refetch()} />
        ) : latestReviews.data!.content.length === 0 ? (
          <EmptyState icon={MessageSquareText} title="No reviews yet" />
        ) : (
          <ul className="grid gap-px bg-line sm:grid-cols-2">
            {latestReviews.data!.content.map((r) => (
              <li key={r.id} className="bg-surface p-5">
                <div className="flex items-center justify-between gap-2">
                  <Stars rating={r.rating} />
                  <span className="text-xs text-muted">{relativeTime(r.createdAt)}</span>
                </div>
                <p className="mt-2 line-clamp-2 text-sm text-body">{r.comment || 'No comment'}</p>
                <p className="mt-1 text-xs text-muted">by {r.authorName || 'Guest'}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <ConfirmDialog
        open={!!rejecting}
        title="Reject this listing?"
        message="The host will see your reason and can fix the listing and resubmit it."
        confirmLabel="Reject listing"
        askReason={{ label: 'Reason for the host', required: true, placeholder: 'e.g. Photos are blurry. Please add clear photos of each room.' }}
        loading={decide.isPending}
        onConfirm={(reason) => rejecting && decide.mutate({ id: rejecting, status: 'REJECTED', reason })}
        onClose={() => setRejecting(null)}
      />
    </>
  );
}
