import { useQueries, useQuery } from '@tanstack/react-query';
import { BadgeCheck, Building2, Download, Search, Star } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { listingsApi } from '@/api/listings';
import { Button } from '@/components/ui/Button';
import { ListingStatusBadge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Fields';
import { PageHeader } from '@/components/ui/Misc';
import { Pagination } from '@/components/ui/Pagination';
import { Segmented } from '@/components/ui/Segmented';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States';
import { Table, Td, Th, Tr } from '@/components/ui/Table';
import { downloadCsv } from '@/lib/csv';
import { formatRs, humanize } from '@/lib/format';
import { useDebounced } from '@/lib/hooks';
import type { ListingStatus } from '@/types/api';

type Tab = 'ALL' | ListingStatus;
const STATUSES: ListingStatus[] = ['PENDING', 'ACTIVE', 'RENTED', 'REJECTED'];

const unit = (p: string) => ({ PER_NIGHT: '/ night', PER_WEEK: '/ week', PER_MONTH: '/ month', PER_HALF_YEAR: '/ 6 months', PER_YEAR: '/ year' })[p] ?? '';

export default function Listings() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const initial = (params.get('status') as ListingStatus | null) ?? 'ALL';
  const [tab, setTab] = useState<Tab>(STATUSES.includes(initial as ListingStatus) ? (initial as ListingStatus) : 'ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const keyword = useDebounced(search.trim());

  useEffect(() => setPage(0), [tab, keyword]);
  useEffect(() => {
    const next = new URLSearchParams(params);
    if (tab === 'ALL') next.delete('status');
    else next.set('status', tab);
    setParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const status = tab === 'ALL' ? undefined : tab;
  const list = useQuery({
    queryKey: ['listings', 'list', { status, keyword }, page],
    queryFn: () => listingsApi.list({ status, keyword: keyword || undefined }, { page, size: 10, sortBy: 'createdAt', sortDirection: 'DESC' }),
    placeholderData: (prev) => prev,
  });

  // Tab counts (shared cache keys with the dashboard)
  const counts = useQueries({
    queries: STATUSES.map((s) => ({
      queryKey: ['count', 'listings', s],
      queryFn: () => listingsApi.list({ status: s }, { size: 1 }),
      select: (p: { totalElements: number }) => p.totalElements,
      staleTime: 30_000,
    })),
  });
  const countOf = (s: ListingStatus) => counts[STATUSES.indexOf(s)]?.data;
  const total = counts.every((c) => c.data !== undefined) ? counts.reduce((a, c) => a + (c.data ?? 0), 0) : undefined;

  function exportCsv() {
    const rows = list.data?.content ?? [];
    downloadCsv(
      `listings-page-${page + 1}.csv`,
      ['Title', 'Area', 'Address', 'Type', 'Space', 'Rent', 'Pricing', 'Status', 'Verified', 'Available', 'Rating', 'Reviews'],
      rows.map((l) => [l.title, l.area, l.address, humanize(l.propertyType), humanize(l.roomType), l.rent, humanize(l.pricingType), '', l.verified, l.available, l.averageRating, l.reviewCount]),
    );
  }

  return (
    <>
      <PageHeader
        title="Listings"
        subtitle="Review new listings, keep quality high and manage what guests can see."
        actions={
          <Button variant="secondary" icon={Download} onClick={exportCsv} disabled={!list.data?.content.length}>
            Export this page
          </Button>
        }
      />

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
          <Segmented<Tab>
            label="Status"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'ALL', label: 'All', count: total },
              ...STATUSES.map((s) => ({ value: s as Tab, label: humanize(s), count: countOf(s) })),
            ]}
          />
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search title or address" className="pl-10" aria-label="Search listings" />
          </div>
        </div>

        {list.isLoading ? (
          <div className="space-y-3 p-5">
            {[0, 1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-14" />
            ))}
          </div>
        ) : list.isError ? (
          <ErrorState error={list.error} onRetry={() => list.refetch()} />
        ) : list.data!.content.length === 0 ? (
          <EmptyState icon={Building2} title="No listings found" message="Try another status or a different search." />
        ) : (
          <>
            <Table>
              <thead>
                <tr>
                  <Th>Listing</Th>
                  <Th>Type</Th>
                  <Th>Rent</Th>
                  <Th>Rating</Th>
                  <Th>Flags</Th>
                  <Th className="text-right">Details</Th>
                </tr>
              </thead>
              <tbody>
                {list.data!.content.map((l) => (
                  <Tr key={l.id} onClick={() => navigate(`/listings/${l.id}`)}>
                    <Td>
                      <div className="flex items-center gap-3">
                        {l.coverImageUrl ? (
                          <img src={l.coverImageUrl} alt="" className="h-12 w-16 shrink-0 rounded-lg object-cover" />
                        ) : (
                          <span className="flex h-12 w-16 shrink-0 items-center justify-center rounded-lg bg-subtle text-muted">
                            <Building2 className="h-5 w-5" />
                          </span>
                        )}
                        <div className="min-w-0">
                          <p className="max-w-[280px] truncate font-bold text-ink">{l.title}</p>
                          <p className="max-w-[280px] truncate text-xs text-muted">{l.area || l.address}</p>
                        </div>
                      </div>
                    </Td>
                    <Td>
                      <p className="font-semibold text-ink">{humanize(l.propertyType)}</p>
                      <p className="text-xs text-muted">{humanize(l.roomType)}</p>
                    </Td>
                    <Td>
                      <p className="font-semibold text-ink">{formatRs(l.rent)}</p>
                      <p className="text-xs text-muted">{unit(l.pricingType)}</p>
                    </Td>
                    <Td>
                      {l.averageRating ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-ink">
                          <Star className="h-4 w-4 fill-warn text-warn" />
                          {l.averageRating.toFixed(1)}
                          <span className="font-normal text-muted">({l.reviewCount ?? 0})</span>
                        </span>
                      ) : (
                        <span className="text-muted">No reviews</span>
                      )}
                    </Td>
                    <Td>
                      <div className="flex flex-wrap items-center gap-2">
                        {l.verified && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-success">
                            <BadgeCheck className="h-4 w-4" /> Verified
                          </span>
                        )}
                        {!l.available && <span className="text-xs font-semibold text-muted">Hidden</span>}
                        {l.rejectionReason && <ListingStatusBadge status="REJECTED" />}
                      </div>
                    </Td>
                    <Td className="text-right">
                      <span className="text-xs font-semibold text-accent">Open</span>
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
            <Pagination data={list.data!} onPage={setPage} />
          </>
        )}
      </Card>
    </>
  );
}
