import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, EyeOff, MessageSquareText, Search, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { reviewsApi } from '@/api/reviews';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Input } from '@/components/ui/Fields';
import { Avatar, PageHeader, Stars } from '@/components/ui/Misc';
import { Pagination } from '@/components/ui/Pagination';
import { Segmented } from '@/components/ui/Segmented';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States';
import { useToast } from '@/context/ToastContext';
import { formatDateTime } from '@/lib/format';
import { useDebounced } from '@/lib/hooks';
import type { Review } from '@/types/api';

type Visibility = 'all' | 'visible' | 'hidden';

export default function Reviews() {
  const [params, setParams] = useSearchParams();
  const listingId = params.get('listingId') ?? undefined;
  const toast = useToast();
  const qc = useQueryClient();

  const [vis, setVis] = useState<Visibility>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [deleting, setDeleting] = useState<Review | null>(null);
  const keyword = useDebounced(search.trim());

  useEffect(() => setPage(0), [vis, keyword, listingId]);

  const hidden = vis === 'all' ? undefined : vis === 'hidden';
  const list = useQuery({
    queryKey: ['reviews', 'list', { keyword, hidden, listingId }, page],
    queryFn: () => reviewsApi.list({ keyword: keyword || undefined, hidden, listingId }, { page, size: 10, sortBy: 'createdAt', sortDirection: 'DESC' }),
    placeholderData: (prev) => prev,
  });

  const after = (m: string) => () => {
    toast.success(m);
    setDeleting(null);
    qc.invalidateQueries({ queryKey: ['reviews'] });
    qc.invalidateQueries({ queryKey: ['count', 'reviews'] });
  };
  const fail = (e: Error) => toast.error(e.message);
  const hide = useMutation({ mutationFn: (id: string) => reviewsApi.hide(id), onSuccess: after('Review hidden from guests.'), onError: fail });
  const unhide = useMutation({ mutationFn: (id: string) => reviewsApi.unhide(id), onSuccess: after('Review is visible again.'), onError: fail });
  const remove = useMutation({ mutationFn: (id: string) => reviewsApi.remove(id), onSuccess: after('Review deleted.'), onError: fail });

  return (
    <>
      <PageHeader title="Reviews" subtitle="Hide reviews that break the rules, or delete spam and abuse." />

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
          <Segmented<Visibility>
            label="Visibility"
            value={vis}
            onChange={setVis}
            options={[
              { value: 'all', label: 'All' },
              { value: 'visible', label: 'Visible' },
              { value: 'hidden', label: 'Hidden' },
            ]}
          />
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search comments" className="pl-10" aria-label="Search reviews" />
          </div>
        </div>
        {listingId && (
          <div className="flex items-center gap-2 border-b border-line bg-subtle px-4 py-2.5 text-xs">
            <span className="text-muted">Showing reviews for one listing:</span>
            <Link to={`/listings/${listingId}`} className="font-semibold text-accent hover:underline">
              open listing
            </Link>
            <button
              onClick={() => {
                const next = new URLSearchParams(params);
                next.delete('listingId');
                setParams(next);
              }}
              className="ml-auto inline-flex items-center gap-1 font-semibold text-muted hover:text-ink"
            >
              <X className="h-3.5 w-3.5" /> Clear
            </button>
          </div>
        )}

        {list.isLoading ? (
          <div className="space-y-3 p-5">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-24" />
            ))}
          </div>
        ) : list.isError ? (
          <ErrorState error={list.error} onRetry={() => list.refetch()} />
        ) : list.data!.content.length === 0 ? (
          <EmptyState icon={MessageSquareText} title="No reviews found" message="Nothing matches these filters." />
        ) : (
          <>
            <ul className="divide-y divide-line">
              {list.data!.content.map((r) => (
                <li key={r.id} className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start">
                  <Avatar name={r.authorName} size={42} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="text-sm font-bold text-ink">{r.authorName || 'Guest'}</span>
                      <Stars rating={r.rating} />
                      {r.hidden && (
                        <Badge tone="warn">
                          <EyeOff className="h-3 w-3" /> Hidden
                        </Badge>
                      )}
                      <span className="text-xs text-muted">{formatDateTime(r.createdAt)}</span>
                    </div>
                    <p className="mt-2 whitespace-pre-line text-sm text-body">{r.comment || <span className="text-muted">No comment</span>}</p>
                    {!!r.imageUrls?.length && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {r.imageUrls.map((u) => (
                          <a key={u} href={u} target="_blank" rel="noreferrer">
                            <img src={u} alt="Review photo" className="h-16 w-16 rounded-lg object-cover" />
                          </a>
                        ))}
                      </div>
                    )}
                    <Link to={`/listings/${r.listingId}`} className="mt-3 inline-block text-xs font-semibold text-accent hover:underline">
                      View listing
                    </Link>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    {r.hidden ? (
                      <Button size="sm" variant="secondary" icon={Eye} loading={unhide.isPending && unhide.variables === r.id} onClick={() => unhide.mutate(r.id)}>
                        Unhide
                      </Button>
                    ) : (
                      <Button size="sm" variant="secondary" icon={EyeOff} loading={hide.isPending && hide.variables === r.id} onClick={() => hide.mutate(r.id)}>
                        Hide
                      </Button>
                    )}
                    <Button size="sm" variant="ghost" icon={Trash2} className="text-danger" onClick={() => setDeleting(r)} aria-label="Delete review">
                      Delete
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
            <Pagination data={list.data!} onPage={setPage} />
          </>
        )}
      </Card>

      <ConfirmDialog
        open={!!deleting}
        title="Delete this review?"
        message="This permanently removes the review and updates the listing's rating. Hiding keeps it on record instead."
        confirmLabel="Delete review"
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}
