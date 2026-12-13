import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, Flag } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { reportsApi, type ReportStatus } from '@/api/reports';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Select } from '@/components/ui/Fields';
import { PageHeader } from '@/components/ui/Misc';
import { Pagination } from '@/components/ui/Pagination';
import { Segmented } from '@/components/ui/Segmented';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States';
import { Table, Td, Th, Tr } from '@/components/ui/Table';
import { useToast } from '@/context/ToastContext';
import { formatDateTime, humanize } from '@/lib/format';

type Tab = 'listings' | 'app';

const STATUS_TONE: Record<ReportStatus, 'warn' | 'info' | 'success' | 'neutral'> = {
  OPEN: 'warn',
  REVIEWED: 'info',
  RESOLVED: 'success',
  DISMISSED: 'neutral',
};

export default function Reports() {
  const [tab, setTab] = useState<Tab>('listings');

  return (
    <>
      <PageHeader
        title="Reports"
        subtitle="Track listing reports (sorted by most reported) and user-submitted app issues."
        actions={
          <Segmented
            label="Report type"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'listings', label: 'Listing reports' },
              { value: 'app', label: 'App reports' },
            ]}
          />
        }
      />

      {tab === 'listings' ? <ListingReportsTab /> : <AppReportsTab />}
    </>
  );
}

function ListingReportsTab() {
  const toast = useToast();
  const qc = useQueryClient();
  const [selectedListingId, setSelectedListingId] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<ReportStatus | ''>('');
  const [summaryPage, setSummaryPage] = useState(0);
  const [reportPage, setReportPage] = useState(0);

  const summaries = useQuery({
    queryKey: ['reports', 'listings', 'summary', summaryPage],
    queryFn: () => reportsApi.listingSummaries({ page: summaryPage, size: 8 }),
  });

  const reports = useQuery({
    queryKey: ['reports', 'listings', 'list', selectedListingId, statusFilter, reportPage],
    queryFn: () =>
      reportsApi.listingReports(
        {
          listingId: selectedListingId || undefined,
          status: statusFilter || undefined,
        },
        { page: reportPage, size: 12 },
      ),
  });

  const updateStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: ReportStatus }) =>
      reportsApi.updateListingReportStatus(id, status),
    onSuccess: () => {
      toast.success('Report status updated.');
      qc.invalidateQueries({ queryKey: ['reports', 'listings'] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader
          title="Most reported listings"
          subtitle="Click a listing row to filter its individual reports below."
          action={
            selectedListingId && (
              <Button size="sm" variant="ghost" onClick={() => setSelectedListingId('')}>
                Clear filter
              </Button>
            )
          }
        />
        {summaries.isLoading ? (
          <div className="space-y-2 p-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
        ) : summaries.isError ? (
          <ErrorState error={summaries.error} onRetry={() => summaries.refetch()} />
        ) : !summaries.data || summaries.data.content.length === 0 ? (
          <EmptyState icon={Flag} title="No listing reports" message="Reported listings will appear here." />
        ) : (
          <>
            <Table>
              <thead>
                <tr>
                  <Th>Listing</Th>
                  <Th>Total reports</Th>
                  <Th>Open</Th>
                  <Th>Latest report</Th>
                  <Th className="text-right">Inspect</Th>
                </tr>
              </thead>
              <tbody>
                {summaries.data.content.map((s) => (
                  <Tr
                    key={s.listingId}
                    className={selectedListingId === s.listingId ? 'bg-brand-soft/40' : 'cursor-pointer'}
                    onClick={() => {
                      setSelectedListingId(s.listingId === selectedListingId ? '' : s.listingId);
                      setReportPage(0);
                    }}
                  >
                    <Td>
                      <div className="font-semibold text-ink">{s.listingTitle}</div>
                      <div className="text-xs text-muted">{s.listingAddress || '—'}</div>
                    </Td>
                    <Td className="font-bold text-ink">{s.reportCount}</Td>
                    <Td>
                      <Badge tone={s.openReportCount > 0 ? 'warn' : 'neutral'}>{s.openReportCount}</Badge>
                    </Td>
                    <Td>{s.latestReportedAt ? formatDateTime(s.latestReportedAt) : '—'}</Td>
                    <Td className="text-right" onClick={(e) => e.stopPropagation()}>
                      <Link
                        to={`/listings/${s.listingId}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
                      >
                        Open <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
            <Pagination data={summaries.data} onPage={setSummaryPage} />
          </>
        )}
      </Card>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
          <h3 className="text-sm font-bold text-ink">
            {selectedListingId ? 'Reports for selected listing' : 'All listing reports'}
          </h3>
          <Select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as typeof statusFilter);
              setReportPage(0);
            }}
            className="w-auto"
          >
            <option value="">All statuses</option>
            <option value="OPEN">Open</option>
            <option value="REVIEWED">Reviewed</option>
            <option value="RESOLVED">Resolved</option>
            <option value="DISMISSED">Dismissed</option>
          </Select>
        </div>
        {reports.isLoading ? (
          <div className="space-y-2 p-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
        ) : reports.isError ? (
          <ErrorState error={reports.error} onRetry={() => reports.refetch()} />
        ) : !reports.data || reports.data.content.length === 0 ? (
          <EmptyState icon={Flag} title="No reports match" message="Try clearing filters." />
        ) : (
          <>
            <Table>
              <thead>
                <tr>
                  <Th>Listing</Th>
                  <Th>Reason & message</Th>
                  <Th>Reporter</Th>
                  <Th>Status</Th>
                  <Th>Update</Th>
                </tr>
              </thead>
              <tbody>
                {reports.data.content.map((r) => (
                  <Tr key={r.id}>
                    <Td className="font-semibold text-ink">{r.listingTitle}</Td>
                    <Td>
                      <div className="font-medium text-ink">{humanize(r.reason)}</div>
                      {r.message && <div className="text-xs text-muted">{r.message}</div>}
                    </Td>
                    <Td>
                      <div className="text-sm text-ink">{r.reporterName || 'User'}</div>
                      <div className="text-xs text-muted">{r.reporterEmail || '—'}</div>
                    </Td>
                    <Td><Badge tone={STATUS_TONE[r.status]}>{r.status}</Badge></Td>
                    <Td>
                      <Select
                        value={r.status}
                        onChange={(e) => updateStatus.mutate({ id: r.id, status: e.target.value as ReportStatus })}
                        className="w-auto"
                      >
                        <option value="OPEN">OPEN</option>
                        <option value="REVIEWED">REVIEWED</option>
                        <option value="RESOLVED">RESOLVED</option>
                        <option value="DISMISSED">DISMISSED</option>
                      </Select>
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
            <Pagination data={reports.data} onPage={setReportPage} />
          </>
        )}
      </Card>
    </div>
  );
}

function AppReportsTab() {
  const toast = useToast();
  const qc = useQueryClient();
  const [selectedTopic, setSelectedTopic] = useState('');
  const [statusFilter, setStatusFilter] = useState<ReportStatus | ''>('');
  const [summaryPage, setSummaryPage] = useState(0);
  const [reportPage, setReportPage] = useState(0);

  const summaries = useQuery({
    queryKey: ['reports', 'app', 'summary', summaryPage],
    queryFn: () => reportsApi.appSummaries({ page: summaryPage, size: 8 }),
  });

  const reports = useQuery({
    queryKey: ['reports', 'app', 'list', selectedTopic, statusFilter, reportPage],
    queryFn: () =>
      reportsApi.appReports(
        { topic: selectedTopic || undefined, status: statusFilter || undefined },
        { page: reportPage, size: 12 },
      ),
  });

  const updateStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: ReportStatus }) =>
      reportsApi.updateAppReportStatus(id, status),
    onSuccess: () => {
      toast.success('App report status updated.');
      qc.invalidateQueries({ queryKey: ['reports', 'app'] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader
          title="Most reported app topics"
          subtitle="Click a topic to filter its reports below."
          action={selectedTopic && <Button size="sm" variant="ghost" onClick={() => setSelectedTopic('')}>Clear filter</Button>}
        />
        {summaries.isLoading ? (
          <div className="space-y-2 p-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
        ) : summaries.isError ? (
          <ErrorState error={summaries.error} onRetry={() => summaries.refetch()} />
        ) : !summaries.data || summaries.data.content.length === 0 ? (
          <EmptyState icon={Flag} title="No app reports" message="User-reported app issues will appear here." />
        ) : (
          <>
            <Table>
              <thead>
                <tr>
                  <Th>Topic</Th>
                  <Th>Total reports</Th>
                  <Th>Open</Th>
                  <Th>Latest</Th>
                </tr>
              </thead>
              <tbody>
                {summaries.data.content.map((s) => (
                  <Tr
                    key={s.topic}
                    className={selectedTopic === s.topic ? 'bg-brand-soft/40' : 'cursor-pointer'}
                    onClick={() => {
                      setSelectedTopic(s.topic === selectedTopic ? '' : s.topic);
                      setReportPage(0);
                    }}
                  >
                    <Td className="font-semibold text-ink">{humanize(s.topic)}</Td>
                    <Td className="font-bold text-ink">{s.reportCount}</Td>
                    <Td><Badge tone={s.openReportCount > 0 ? 'warn' : 'neutral'}>{s.openReportCount}</Badge></Td>
                    <Td>{s.latestReportedAt ? formatDateTime(s.latestReportedAt) : '—'}</Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
            <Pagination data={summaries.data} onPage={setSummaryPage} />
          </>
        )}
      </Card>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
          <h3 className="text-sm font-bold text-ink">
            {selectedTopic ? `Reports: ${humanize(selectedTopic)}` : 'All app reports'}
          </h3>
          <Select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as typeof statusFilter);
              setReportPage(0);
            }}
            className="w-auto"
          >
            <option value="">All statuses</option>
            <option value="OPEN">Open</option>
            <option value="REVIEWED">Reviewed</option>
            <option value="RESOLVED">Resolved</option>
            <option value="DISMISSED">Dismissed</option>
          </Select>
        </div>
        {reports.isLoading ? (
          <div className="space-y-2 p-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
        ) : reports.isError ? (
          <ErrorState error={reports.error} onRetry={() => reports.refetch()} />
        ) : !reports.data || reports.data.content.length === 0 ? (
          <EmptyState icon={Flag} title="No app reports match" message="Try clearing filters." />
        ) : (
          <>
            <Table>
              <thead>
                <tr>
                  <Th>Topic & message</Th>
                  <Th>Reporter</Th>
                  <Th>Platform</Th>
                  <Th>Status</Th>
                  <Th>Update</Th>
                </tr>
              </thead>
              <tbody>
                {reports.data.content.map((r) => (
                  <Tr key={r.id}>
                    <Td>
                      <div className="font-medium text-ink">{humanize(r.topic)}</div>
                      {r.message && <div className="text-xs text-muted">{r.message}</div>}
                    </Td>
                    <Td>
                      <div className="text-sm text-ink">{r.reporterName || 'User'}</div>
                      <div className="text-xs text-muted">{r.reporterEmail || '—'}</div>
                    </Td>
                    <Td>{[r.platform, r.appVersion].filter(Boolean).join(' · ') || '—'}</Td>
                    <Td><Badge tone={STATUS_TONE[r.status]}>{r.status}</Badge></Td>
                    <Td>
                      <Select
                        value={r.status}
                        onChange={(e) => updateStatus.mutate({ id: r.id, status: e.target.value as ReportStatus })}
                        className="w-auto"
                      >
                        <option value="OPEN">OPEN</option>
                        <option value="REVIEWED">REVIEWED</option>
                        <option value="RESOLVED">RESOLVED</option>
                        <option value="DISMISSED">DISMISSED</option>
                      </Select>
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
            <Pagination data={reports.data} onPage={setReportPage} />
          </>
        )}
      </Card>
    </div>
  );
}
