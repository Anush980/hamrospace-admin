import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Megaphone, Send, StopCircle } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import {
  notificationsApi,
  type BroadcastAudience,
  type RepeatFrequency,
} from '@/api/notifications';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Field, Input, Select, Textarea } from '@/components/ui/Fields';
import { PageHeader } from '@/components/ui/Misc';
import { Pagination } from '@/components/ui/Pagination';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States';
import { Table, Td, Th, Tr } from '@/components/ui/Table';
import { useToast } from '@/context/ToastContext';
import { formatDateTime } from '@/lib/format';

const PRESETS = [
  {
    label: 'Weekend discount',
    title: 'Weekend stay deals are live!',
    message: 'Explore verified rooms and flats across Kathmandu with zero hidden fees.',
  },
  {
    label: 'Host reminder',
    title: 'Keep your listing availability updated',
    message: 'Mark your room as available or unavailable anytime so guests get accurate results.',
  },
  {
    label: 'Maintenance notice',
    title: 'Scheduled maintenance',
    message: 'HamroSpace will undergo brief maintenance tonight. Thank you for your patience.',
  },
];

export default function Broadcasts() {
  const toast = useToast();
  const qc = useQueryClient();
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [category, setCategory] = useState<'PROMOTION' | 'ANNOUNCEMENT' | 'IMPORTANT'>('PROMOTION');
  const [audience, setAudience] = useState<BroadcastAudience>('ALL_USERS');
  const [scheduledAt, setScheduledAt] = useState('');
  const [repeatFrequency, setRepeatFrequency] = useState<RepeatFrequency>('NONE');
  const [repeatUntil, setRepeatUntil] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(0);

  const list = useQuery({
    queryKey: ['broadcasts', statusFilter, page],
    queryFn: () => notificationsApi.broadcasts(statusFilter || undefined, { page, size: 12 }),
  });

  const send = useMutation({
    mutationFn: () =>
      notificationsApi.sendPromotional({
        title: title.trim(),
        message: message.trim(),
        category,
        audience,
        scheduledAt: scheduledAt ? new Date(scheduledAt).toISOString() : null,
        repeatFrequency,
        repeatUntil: repeatUntil ? new Date(repeatUntil).toISOString() : null,
      }),
    onSuccess: (res) => {
      toast.success(
        scheduledAt
          ? 'Broadcast scheduled.'
          : `Broadcast sent (${res.sentCount} recipients).`,
      );
      setTitle('');
      setMessage('');
      setScheduledAt('');
      setRepeatFrequency('NONE');
      setRepeatUntil('');
      qc.invalidateQueries({ queryKey: ['broadcasts'] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const stop = useMutation({
    mutationFn: (id: string) => notificationsApi.stopBroadcast(id),
    onSuccess: () => {
      toast.success('Broadcast stopped.');
      qc.invalidateQueries({ queryKey: ['broadcasts'] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) return;
    send.mutate();
  };

  return (
    <>
      <PageHeader
        title="Broadcasts"
        subtitle="Send immediate push notifications or schedule recurring announcements."
      />

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="p-5 lg:col-span-2">
          <CardHeader title="New broadcast" subtitle="Choose a preset or compose a custom notification." />
          <div className="mb-4 flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <Button
                key={p.label}
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => {
                  setTitle(p.title);
                  setMessage(p.message);
                }}
              >
                {p.label}
              </Button>
            ))}
          </div>

          <form onSubmit={submit} className="space-y-4">
            <Field label="Title">
              <Input value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="Notification title" />
            </Field>
            <Field label="Message">
              <Textarea rows={3} value={message} onChange={(e) => setMessage(e.target.value)} required placeholder="Notification message" />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Category">
                <Select value={category} onChange={(e) => setCategory(e.target.value as typeof category)}>
                  <option value="PROMOTION">Promotion</option>
                  <option value="ANNOUNCEMENT">Announcement</option>
                  <option value="IMPORTANT">Important</option>
                </Select>
              </Field>
              <Field label="Audience">
                <Select value={audience} onChange={(e) => setAudience(e.target.value as BroadcastAudience)}>
                  <option value="ALL_USERS">All users</option>
                  <option value="HOSTS">Hosts only</option>
                  <option value="GUESTS">Guests only</option>
                  <option value="ALL_DEVICES">All devices (incl. anon)</option>
                </Select>
              </Field>
            </div>
            <Field label="Schedule date/time (optional)">
              <Input type="datetime-local" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Repeat">
                <Select value={repeatFrequency} onChange={(e) => setRepeatFrequency(e.target.value as RepeatFrequency)}>
                  <option value="NONE">One-time</option>
                  <option value="DAILY">Daily</option>
                  <option value="WEEKLY">Weekly</option>
                  <option value="MONTHLY">Monthly</option>
                </Select>
              </Field>
              {repeatFrequency !== 'NONE' && (
                <Field label="Repeat until (optional)">
                  <Input type="datetime-local" value={repeatUntil} onChange={(e) => setRepeatUntil(e.target.value)} />
                </Field>
              )}
            </div>
            <Button type="submit" icon={Send} loading={send.isPending} className="w-full">
              {scheduledAt ? 'Schedule broadcast' : 'Send broadcast'}
            </Button>
          </form>
        </Card>

        <Card className="lg:col-span-3">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
            <h3 className="text-sm font-bold text-ink">Scheduled & past broadcasts</h3>
            <Select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(0);
              }}
              className="w-auto"
            >
              <option value="">All statuses</option>
              <option value="SCHEDULED">Scheduled</option>
              <option value="SENT">Sent</option>
              <option value="STOPPED">Stopped</option>
              <option value="FAILED">Failed</option>
            </Select>
          </div>

          {list.isLoading ? (
            <div className="space-y-3 p-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
          ) : list.isError ? (
            <ErrorState error={list.error} onRetry={() => list.refetch()} />
          ) : !list.data || list.data.content.length === 0 ? (
            <EmptyState icon={Megaphone} title="No broadcasts yet" message="Scheduled and sent broadcasts appear here." />
          ) : (
            <>
              <Table>
                <thead>
                  <tr>
                    <Th>Broadcast</Th>
                    <Th>Schedule</Th>
                    <Th>Status</Th>
                    <Th className="text-right">Action</Th>
                  </tr>
                </thead>
                <tbody>
                  {list.data.content.map((b) => {
                    const tone = b.status === 'SENT' ? 'success' : b.status === 'SCHEDULED' ? 'warn' : b.status === 'FAILED' ? 'danger' : 'neutral';
                    return (
                      <Tr key={b.id}>
                        <Td>
                          <div className="font-semibold text-ink">{b.title}</div>
                          <div className="line-clamp-2 text-xs text-muted">{b.message}</div>
                        </Td>
                        <Td>
                          <div className="text-xs text-ink">
                            {b.scheduledAt ? formatDateTime(b.scheduledAt) : b.sentAt ? formatDateTime(b.sentAt) : '—'}
                          </div>
                          {b.repeatFrequency && b.repeatFrequency !== 'NONE' && (
                            <div className="text-[11px] text-muted">Repeats: {b.repeatFrequency}</div>
                          )}
                        </Td>
                        <Td><Badge tone={tone}>{b.status}</Badge></Td>
                        <Td className="text-right">
                          {(b.status === 'SCHEDULED' || (b.repeatFrequency && b.repeatFrequency !== 'NONE' && b.status !== 'STOPPED')) && (
                            <Button
                              size="sm"
                              variant="ghost"
                              icon={StopCircle}
                              loading={stop.isPending}
                              onClick={() => stop.mutate(b.id)}
                            >
                              Stop
                            </Button>
                          )}
                        </Td>
                      </Tr>
                    );
                  })}
                </tbody>
              </Table>
              <Pagination data={list.data} onPage={setPage} />
            </>
          )}
        </Card>
      </div>
    </>
  );
}
