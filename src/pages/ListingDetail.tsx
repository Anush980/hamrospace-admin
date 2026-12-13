import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, BadgeCheck, Check, ExternalLink, Eye, EyeOff, MapPin, MessageSquareText, RotateCcw, X } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { listingsApi } from '@/api/listings';
import { Badge, ListingStatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Switch } from '@/components/ui/Fields';
import { Avatar, DetailRow, Stars } from '@/components/ui/Misc';
import { ErrorState, Skeleton } from '@/components/ui/States';
import { useToast } from '@/context/ToastContext';
import { cn } from '@/lib/cn';
import { formatDate, formatDateTime, formatRs, humanize } from '@/lib/format';
import type { ListingStatus } from '@/types/api';

export default function ListingDetail() {
  const { id = '' } = useParams();
  const toast = useToast();
  const qc = useQueryClient();
  const [photo, setPhoto] = useState(0);
  const [rejecting, setRejecting] = useState(false);

  const q = useQuery({ queryKey: ['listings', 'detail', id], queryFn: () => listingsApi.get(id) });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['listings'] });
    qc.invalidateQueries({ queryKey: ['count', 'listings'] });
  };
  const onError = (e: Error) => toast.error(e.message);

  const setStatus = useMutation({
    mutationFn: ({ status, reason }: { status: ListingStatus; reason?: string }) => listingsApi.setStatus(id, status, reason),
    onSuccess: (_d, v) => {
      toast.success(
        { ACTIVE: 'Listing approved and published.', REJECTED: 'Listing rejected.', PENDING: 'Moved back to pending.', RENTED: 'Marked as rented.' }[v.status],
      );
      setRejecting(false);
      refresh();
    },
    onError,
  });
  const setActive = useMutation({ mutationFn: (v: boolean) => listingsApi.setActive(id, v), onSuccess: () => { toast.success('Visibility updated.'); refresh(); }, onError });
  const setVerified = useMutation({ mutationFn: (v: boolean) => listingsApi.setVerified(id, v), onSuccess: () => { toast.success('Verification updated.'); refresh(); }, onError });

  if (q.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-96" />
      </div>
    );
  }
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;

  const l = q.data!;
  const images = [...(l.images ?? [])].sort((a, b) => a.displayOrder - b.displayOrder);
  const photos = images.length ? images.map((i) => i.publicUrl) : l.coverImageUrl ? [l.coverImageUrl] : [];
  const mapLink = l.latitude || l.longitude ? `https://www.openstreetmap.org/?mlat=${l.latitude}&mlon=${l.longitude}#map=17/${l.latitude}/${l.longitude}` : null;
  const busy = setStatus.isPending;

  return (
    <>
      <Link to="/listings" className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> All listings
      </Link>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <ListingStatusBadge status={l.status} />
            {l.verified && (
              <Badge tone="success">
                <BadgeCheck className="h-3.5 w-3.5" /> Verified
              </Badge>
            )}
            {!l.available && <Badge>Hidden from guests</Badge>}
          </div>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-ink">{l.title}</h1>
          {l.tagline && <p className="mt-1 text-sm text-muted">{l.tagline}</p>}
        </div>
        <Link to={`/reviews?listingId=${l.id}`} className="inline-flex items-center gap-2 rounded-xl border border-edge bg-surface px-4 py-2.5 text-sm font-semibold text-ink hover:bg-subtle">
          <MessageSquareText className="h-4 w-4" /> Reviews for this listing
        </Link>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <Card className="overflow-hidden">
            {photos.length ? (
              <>
                <div className="aspect-[16/9] bg-subtle">
                  <img src={photos[Math.min(photo, photos.length - 1)]} alt={l.title} className="h-full w-full object-cover" />
                </div>
                {photos.length > 1 && (
                  <div className="flex gap-2 overflow-x-auto p-3">
                    {photos.map((src, i) => (
                      <button key={src + i} onClick={() => setPhoto(i)} className={cn('h-16 w-24 shrink-0 overflow-hidden rounded-lg border-2', i === photo ? 'border-accent' : 'border-transparent opacity-80 hover:opacity-100')} aria-label={`Photo ${i + 1}`}>
                        <img src={src} alt="" className="h-full w-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="flex aspect-[16/6] items-center justify-center bg-subtle text-sm text-muted">No photos uploaded</div>
            )}
          </Card>

          <Card>
            <CardHeader title="Description" />
            <p className="whitespace-pre-line px-5 py-4 text-sm leading-relaxed text-body">{l.description}</p>
          </Card>

          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader title="Property" />
              <dl className="px-5 py-1">
                <DetailRow label="Type">{humanize(l.propertyType)}</DetailRow>
                <DetailRow label="Space">{humanize(l.roomType)}</DetailRow>
                <DetailRow label="Bedrooms">{l.bedrooms ?? '-'}</DetailRow>
                <DetailRow label="Beds">{l.beds ?? '-'}</DetailRow>
                <DetailRow label="Bathrooms">{l.bathrooms ?? '-'}</DetailRow>
                <DetailRow label="Max guests">{l.maxGuests ?? '-'}</DetailRow>
                <DetailRow label="Area">{l.areaSqFt ? `${l.areaSqFt} sq ft` : '-'}</DetailRow>
                <DetailRow label="Minimum stay">{l.minStayMonths ? `${l.minStayMonths} months` : '-'}</DetailRow>
                <DetailRow label="Available from">{formatDate(l.availableFrom)}</DetailRow>
              </dl>
            </Card>
            <Card>
              <CardHeader title="Price and location" />
              <dl className="px-5 py-1">
                <DetailRow label="Rent">
                  {formatRs(l.rent)} <span className="font-normal text-muted">{humanize(l.pricingType).toLowerCase()}</span>
                </DetailRow>
                <DetailRow label="Deposit">{formatRs(l.deposit)}</DetailRow>
                <DetailRow label="Public area">{l.area || '-'}</DetailRow>
                <DetailRow label="Address">{l.address}</DetailRow>
                <DetailRow label="Coordinates">
                  {l.latitude || l.longitude ? `${l.latitude.toFixed(5)}, ${l.longitude.toFixed(5)}` : <span className="text-danger">Missing</span>}
                </DetailRow>
                <DetailRow label="Rating">{l.averageRating ? <span className="inline-flex items-center gap-2"><Stars rating={l.averageRating} /> {l.averageRating.toFixed(1)} ({l.reviewCount ?? 0})</span> : 'No reviews'}</DetailRow>
                <DetailRow label="Created">{formatDateTime(l.createdAt)}</DetailRow>
                <DetailRow label="Updated">{formatDateTime(l.updatedAt)}</DetailRow>
              </dl>
              {mapLink && (
                <div className="border-t border-line px-5 py-3">
                  <a href={mapLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm font-semibold text-accent hover:underline">
                    <MapPin className="h-4 w-4" /> Open on map <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              )}
            </Card>
          </div>

          {(l.amenities?.length || l.houseRules?.length) ? (
            <div className="grid gap-6 md:grid-cols-2">
              <Card>
                <CardHeader title="Amenities" />
                <div className="flex flex-wrap gap-2 px-5 py-4">
                  {l.amenities?.length ? l.amenities.map((a) => <Badge key={a.id}>{a.name}</Badge>) : <span className="text-sm text-muted">None selected</span>}
                </div>
              </Card>
              <Card>
                <CardHeader title="House rules" />
                <ul className="space-y-1.5 px-5 py-4 text-sm">
                  {l.houseRules?.length ? l.houseRules.map((r) => <li key={r} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-muted" />{r}</li>) : <li className="text-muted">None set</li>}
                </ul>
              </Card>
            </div>
          ) : null}
        </div>

        <div className="space-y-6 xl:sticky xl:top-24 xl:self-start">
          <Card>
            <CardHeader title="Moderation" subtitle="Decide what happens to this listing" />
            <div className="space-y-3 p-5">
              {l.rejectionReason && l.status === 'REJECTED' && (
                <div className="rounded-xl border border-danger/30 bg-danger-soft p-3 text-sm">
                  <p className="font-bold text-danger">Rejection reason</p>
                  <p className="mt-1 text-body">{l.rejectionReason}</p>
                </div>
              )}
              {l.status !== 'ACTIVE' && (
                <Button variant="success" icon={Check} className="w-full" loading={busy && setStatus.variables?.status === 'ACTIVE'} onClick={() => setStatus.mutate({ status: 'ACTIVE' })}>
                  Approve and publish
                </Button>
              )}
              {l.status !== 'REJECTED' && (
                <Button variant="secondary" icon={X} className="w-full" disabled={busy} onClick={() => setRejecting(true)}>
                  Reject with a reason
                </Button>
              )}
              {l.status === 'ACTIVE' && (
                <Button variant="secondary" icon={RotateCcw} className="w-full" disabled={busy} onClick={() => setStatus.mutate({ status: 'PENDING' })}>
                  Send back to pending
                </Button>
              )}
              {l.status !== 'RENTED' && l.status === 'ACTIVE' && (
                <Button variant="secondary" className="w-full" disabled={busy} onClick={() => setStatus.mutate({ status: 'RENTED' })}>
                  Mark as rented
                </Button>
              )}
              {l.status === 'RENTED' && (
                <Button variant="secondary" className="w-full" disabled={busy} onClick={() => setStatus.mutate({ status: 'ACTIVE' })}>
                  Make available again
                </Button>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader title="Visibility" />
            <div className="divide-y divide-line px-5">
              <div className="flex items-center justify-between gap-4 py-4">
                <div className="flex items-start gap-3">
                  {l.available ? <Eye className="mt-0.5 h-5 w-5 text-muted" /> : <EyeOff className="mt-0.5 h-5 w-5 text-muted" />}
                  <div>
                    <p className="text-sm font-bold text-ink">Visible to guests</p>
                    <p className="text-xs text-muted">Turn off to hide it without rejecting.</p>
                  </div>
                </div>
                <Switch label="Visible to guests" checked={l.available} disabled={setActive.isPending} onChange={(v) => setActive.mutate(v)} />
              </div>
              <div className="flex items-center justify-between gap-4 py-4">
                <div className="flex items-start gap-3">
                  <BadgeCheck className="mt-0.5 h-5 w-5 text-muted" />
                  <div>
                    <p className="text-sm font-bold text-ink">Verified</p>
                    <p className="text-xs text-muted">Shows the verified badge to guests.</p>
                  </div>
                </div>
                <Switch label="Verified" checked={l.verified} disabled={setVerified.isPending} onChange={(v) => setVerified.mutate(v)} />
              </div>
            </div>
          </Card>

          {l.host && (
            <Card>
              <CardHeader title="Host" />
              <div className="flex items-center gap-3 p-5">
                <Avatar name={l.host.fullName || l.host.email} src={l.host.profileImageUrl} size={44} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-ink">{l.host.fullName || 'Host'}</p>
                  <p className="truncate text-xs text-muted">{l.host.email}</p>
                </div>
                <Link to={`/users?user=${l.host.userId}`} className="text-xs font-semibold text-accent hover:underline">
                  View user
                </Link>
              </div>
            </Card>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={rejecting}
        title="Reject this listing?"
        message="The host will see your reason and can fix the listing and resubmit it."
        confirmLabel="Reject listing"
        askReason={{ label: 'Reason for the host', required: true, placeholder: 'e.g. Please add clear photos of each room.' }}
        loading={setStatus.isPending}
        onConfirm={(reason) => setStatus.mutate({ status: 'REJECTED', reason })}
        onClose={() => setRejecting(false)}
      />
    </>
  );
}
