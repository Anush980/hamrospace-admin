import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Megaphone, Send, StopCircle } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import {
  notificationsApi,
  type BroadcastAudience,
  type BroadcastType,
  type NotificationRecurrence,
} from '@/api/notifications';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Field, Input, Select, Textarea } from '@/components/ui/Fields';
import { PageHeader } from '@/components/ui/Misc';
import { Pagination } from '@/components/ui/Pagination';
import { Segmented } from '@/components/ui/Segmented';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/States';
import { Table, Td, Th, Tr } from '@/components/ui/Table';
import { useToast } from '@/context/ToastContext';
import { formatDateTime } from '@/lib/format';

type ScheduleMode = 'now' | 'today' | 'custom';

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

function defaultTodayTime(): string {
  const d = new Date(Date.now() + 15 * 60_000);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export default function Broadcasts() {
  const toast = useToast();
  const qc = useQueryClient();
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [type, setType] = useState<BroadcastType>('PROMOTION');
  const [audience, setAudience] = useState<BroadcastAudience>('ALL_USERS');
  const [recipientId, setRecipientId] = useState('');
  const [scheduleMode, setScheduleMode] = useState<ScheduleMode>('now');
  const [todayTime, setTodayTime] = useState(defaultTodayTime);
  const [customDateTime, setCustomDateTime] = useState('');
  const [recurrence, setRecurrence] = useState<NotificationRecurrence>('NONE');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(0);

  const list = useQuery({
    queryKey: ['broadcasts', statusFilter, page],
    queryFn: () => notificationsApi.broadcasts(statusFilter || undefined, { page, size: 12 }),
  });

  function resolveScheduledAt(): string | null {
    if (scheduleMode === 'now') return null;
    if (scheduleMode === 'today') {
      const [hh, mm] = todayTime.split(':').map(Number);
      if (Number.isNaN(hh) || Number.isNaN(mm)) return null;
      const d = new Date();
      d.setHours(hh, mm, 0, 0);
      return d.toISOString();
    }
    return customDateTime ? new Date(customDateTime).toISOString() : null;
  }

  const send = useMutation({
    mutationFn: () => {
      const scheduledIso = resolveScheduledAt();
      return notificationsApi.sendPromotional({
        title: title.trim(),
        message: message.trim(),
        type,
        audience,
        recipientId: audience === 'SINGLE_USER' ? recipientId.trim() || null : null,
        scheduledAt: scheduledIso,
        recurrence,
      });
    },
    onSuccess: (count) => {
      toast.success(
        scheduleMode === 'now'
          ? `Broadcast sent (${count ?? 0} recipients).`
          : 'Broadcast scheduled.',
      );
      setTitle('');
      setMessage('');
      setRecipientId('');
      setScheduleMode('now');
      setCustomDateTime('');
      setRecurrence('NONE');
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
    if (audience === 'SINGLE_USER' && !recipientId.trim()) {
      toast.error('Please enter a recipient user ID.');
      return;
    }
    if (scheduleMode === 'custom' && !customDateTime) {
      toast.error('Please pick a date and time.');
      return;
    }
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
              <Field label="Type">
                <Select value={type} onChange={(e) => setType(e.target.value as BroadcastType)}>
                  <option value="PROMOTION">Promotion</option>
                  <option value="ANNOUNCEMENT">Announcement</option>
                </Select>
              </Field>
              <Field label="Audience">
                <Select value={audience} onChange={(e) => setAudience(e.target.value as BroadcastAudience)}>
                  <option value="ALL_USERS">All users</option>
                  <option value="SINGLE_USER">Single user</option>
                </Select>
              </Field>
            </div>
            {audience === 'SINGLE_USER' && (
              <Field label="Recipient User ID">
                <Input value={recipientId} onChange={(e) => setRecipientId(e.target.value)} placeholder="User UUID" />
              </Field>
            )}

            <Field label="When to send">
              <Segmented
                label="Send timing"
                value={scheduleMode}
                onChange={setScheduleMode}
                options={[
                  { value: 'now', label: 'Immediately' },
                  { value: 'today', label: 'Today (time)' },
                  { value: 'custom', label: 'Pick date' },
                ]}
              />
            </Field>

            {scheduleMode === 'today' && (
              <Field label="Time today">
                <Input type="time" value={todayTime} onChange={(e) => setTodayTime(e.target.value)} required />
              </Field>
            )}

            {scheduleMode === 'custom' && (
              <Field label="Date & time">
                <Input type="datetime-local" value={customDateTime} onChange={(e) => setCustomDateTime(e.target.value)} required />
              </Field>
            )}

            <Field label="Repeat">
              <Select value={recurrence} onChange={(e) => setRecurrence(e.target.value as NotificationRecurrence)}>
                <option value="NONE">One-time</option>
                <option value="DAILY">Daily</option>
                <option value="WEEKLY">Weekly</option>
              </Select>
            </Field>

            <Button type="submit" icon={Send} loading={send.isPending} className="w-full">
              {scheduleMode === 'now' ? 'Send immediately' : 'Schedule broadcast'}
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
                      <Tr key={b.broadcastId}>
                        <Td>
                          <div className="font-semibold text-ink">{b.title}</div>
                          <div className="line-clamp-2 text-xs text-muted">{b.message}</div>
                        </Td>
                        <Td>
                          <div className="text-xs text-ink">
                            {b.scheduledAt ? formatDateTime(b.scheduledAt) : b.sentAt ? formatDateTime(b.sentAt) : '—'}
                          </div>
                          {b.recurrence && b.recurrence !== 'NONE' && (
                            <div className="text-[11px] text-muted">Repeats: {b.recurrence}</div>
                          )}
                        </Td>
                        <Td><Badge tone={tone}>{b.status}</Badge></Td>
                        <Td className="text-right">
                          {(b.status === 'SCHEDULED' || (b.recurrence && b.recurrence !== 'NONE' && b.status !== 'STOPPED')) && (
                            <Button
                              size="sm"
                              variant="ghost"
                              icon={StopCircle}
                              loading={stop.isPending}
                              onClick={() => stop.mutate(b.broadcastId)}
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
