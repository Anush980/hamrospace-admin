import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BadgeCheck, Download, KeyRound, Search, ShieldAlert, ShieldCheck, UserX, Users as UsersIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { usersApi } from '@/api/users';
import { Badge, UserStatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Input, Select, Switch } from '@/components/ui/Fields';
import { Modal } from '@/components/ui/Modal';
import { Avatar, DetailRow, PageHeader } from '@/components/ui/Misc';
import { Pagination } from '@/components/ui/Pagination';
import { EmptyState, ErrorState, Skeleton, Spinner } from '@/components/ui/States';
import { Table, Td, Th, Tr } from '@/components/ui/Table';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { downloadCsv } from '@/lib/csv';
import { formatDate, formatDateTime, humanize } from '@/lib/format';
import { useDebounced } from '@/lib/hooks';
import type { UserRole, UserStatus } from '@/types/api';

export default function Users() {
  const [params, setParams] = useSearchParams();
  const selected = params.get('user');
  const [search, setSearch] = useState('');
  const [role, setRole] = useState<UserRole | ''>('');
  const [status, setStatus] = useState<UserStatus | ''>('');
  const [page, setPage] = useState(0);
  const keyword = useDebounced(search.trim());

  useEffect(() => setPage(0), [keyword, role, status]);

  const list = useQuery({
    queryKey: ['users', 'list', { keyword, role, status }, page],
    queryFn: () => usersApi.list({ keyword: keyword || undefined, role: role || undefined, status: status || undefined }, { page, size: 10, sortBy: 'createdAt', sortDirection: 'DESC' }),
    placeholderData: (prev) => prev,
  });

  function open(id: string | null) {
    const next = new URLSearchParams(params);
    if (id) next.set('user', id);
    else next.delete('user');
    setParams(next, { replace: false });
  }

  function exportCsv() {
    const rows = list.data?.content ?? [];
    downloadCsv(
      `users-page-${page + 1}.csv`,
      ['Name', 'Email', 'Role', 'Status', 'Email verified', 'Joined'],
      rows.map((u) => [u.fullName, u.email, u.role, u.status, u.emailVerified, u.createdAt]),
    );
  }

  return (
    <>
      <PageHeader
        title="Users"
        subtitle="Look after accounts: roles, suspensions, email verification and password resets."
        actions={
          <Button variant="secondary" icon={Download} onClick={exportCsv} disabled={!list.data?.content.length}>
            Export this page
          </Button>
        }
      />

      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name or email" className="pl-10" aria-label="Search users" />
          </div>
          <Select value={role} onChange={(e) => setRole(e.target.value as UserRole | '')} className="w-auto" aria-label="Filter by role">
            <option value="">All roles</option>
            <option value="ADMIN">Admins</option>
            <option value="USER">Users</option>
          </Select>
          <Select value={status} onChange={(e) => setStatus(e.target.value as UserStatus | '')} className="w-auto" aria-label="Filter by status">
            <option value="">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="SUSPENDED">Suspended</option>
            <option value="BLOCKED">Blocked</option>
          </Select>
        </div>

        {list.isLoading ? (
          <div className="space-y-3 p-5">
            {[0, 1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-12" />
            ))}
          </div>
        ) : list.isError ? (
          <ErrorState error={list.error} onRetry={() => list.refetch()} />
        ) : list.data!.content.length === 0 ? (
          <EmptyState icon={UsersIcon} title="No users found" message="Try different filters or search terms." />
        ) : (
          <>
            <Table>
              <thead>
                <tr>
                  <Th>User</Th>
                  <Th>Role</Th>
                  <Th>Status</Th>
                  <Th>Email</Th>
                  <Th>Joined</Th>
                </tr>
              </thead>
              <tbody>
                {list.data!.content.map((u) => (
                  <Tr key={u.id} onClick={() => open(u.id)}>
                    <Td>
                      <div className="flex items-center gap-3">
                        <Avatar name={u.fullName || u.email} />
                        <div className="min-w-0">
                          <p className="max-w-[260px] truncate font-bold text-ink">{u.fullName || 'No name'}</p>
                          <p className="max-w-[260px] truncate text-xs text-muted">{u.email}</p>
                        </div>
                      </div>
                    </Td>
                    <Td>{u.role === 'ADMIN' ? <Badge tone="brand">Admin</Badge> : <Badge>User</Badge>}</Td>
                    <Td>
                      <UserStatusBadge status={u.status} />
                    </Td>
                    <Td>
                      {u.emailVerified ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-success">
                          <BadgeCheck className="h-4 w-4" /> Verified
                        </span>
                      ) : (
                        <span className="text-xs font-semibold text-warn">Not verified</span>
                      )}
                    </Td>
                    <Td className="whitespace-nowrap text-muted">{formatDate(u.createdAt)}</Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
            <Pagination data={list.data!} onPage={setPage} />
          </>
        )}
      </Card>

      <UserDrawer id={selected} onClose={() => open(null)} />
    </>
  );
}

function UserDrawer({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { user: me } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['users', 'detail', id], queryFn: () => usersApi.get(id!), enabled: !!id });

  const [roleDraft, setRoleDraft] = useState<UserRole>('USER');
  const [confirm, setConfirm] = useState<null | 'role' | 'reset' | UserStatus>(null);

  useEffect(() => {
    if (q.data) setRoleDraft(q.data.role);
  }, [q.data]);

  const done = (message: string) => () => {
    toast.success(message);
    setConfirm(null);
    qc.invalidateQueries({ queryKey: ['users'] });
    qc.invalidateQueries({ queryKey: ['count', 'users'] });
  };
  const fail = (e: Error) => toast.error(e.message);

  const setRole = useMutation({ mutationFn: (r: UserRole) => usersApi.setRole(id!, r), onSuccess: done('Role updated.'), onError: fail });
  const setStatus = useMutation({ mutationFn: ({ s, reason }: { s: UserStatus; reason?: string }) => usersApi.setStatus(id!, s, reason), onSuccess: done('Status updated.'), onError: fail });
  const setVerified = useMutation({ mutationFn: (v: boolean) => usersApi.setVerification(id!, v), onSuccess: done('Verification updated.'), onError: fail });
  const reset = useMutation({ mutationFn: () => usersApi.sendPasswordReset(id!), onSuccess: done('Password reset email sent.'), onError: fail });

  const u = q.data;
  const isSelf = !!u && !!me && u.email.toLowerCase() === me.email.toLowerCase();

  return (
    <Modal open={!!id} onClose={onClose} variant="drawer" title={u ? u.fullName || u.email : 'User'} description={u?.email}>
      {q.isLoading ? (
        <div className="flex justify-center py-16">
          <Spinner className="h-7 w-7" />
        </div>
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : u ? (
        <div className="space-y-6">
          <div className="flex items-center gap-4">
            <Avatar name={u.fullName || u.email} size={56} />
            <div className="flex flex-wrap gap-2">
              {u.role === 'ADMIN' ? <Badge tone="brand">Admin</Badge> : <Badge>User</Badge>}
              <UserStatusBadge status={u.status} />
              {u.emailVerified ? <Badge tone="success">Email verified</Badge> : <Badge tone="warn">Email not verified</Badge>}
            </div>
          </div>
          <Link to={`/bookings?userId=${encodeURIComponent(u.id)}`} className="inline-flex min-h-[40px] items-center rounded-xl border border-edge px-3.5 text-sm font-semibold text-accent hover:bg-subtle">
            View bookings
          </Link>

          {isSelf && (
            <div className="flex gap-2.5 rounded-xl border border-info/30 bg-info-soft p-3 text-sm text-info">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
              This is your own account. Role and status changes are disabled so you cannot lock yourself out.
            </div>
          )}

          <dl>
            <DetailRow label="Full name">{u.fullName || '-'}</DetailRow>
            <DetailRow label="Email">{u.email}</DetailRow>
            <DetailRow label="Joined">{formatDateTime(u.createdAt)}</DetailRow>
            <DetailRow label="User ID">
              <span className="break-all font-mono text-xs font-medium">{u.id}</span>
            </DetailRow>
            {u.blockedReason && <DetailRow label="Reason">{u.blockedReason}</DetailRow>}
          </dl>

          <section>
            <h3 className="mb-3 text-sm font-bold text-ink">Account status</h3>
            <div className="flex flex-wrap gap-2">
              {(['ACTIVE', 'SUSPENDED', 'BLOCKED'] as UserStatus[]).map((s) => (
                <Button
                  key={s}
                  size="sm"
                  variant={u.status === s ? 'primary' : 'secondary'}
                  disabled={isSelf || u.status === s || setStatus.isPending}
                  icon={s === 'ACTIVE' ? ShieldCheck : s === 'SUSPENDED' ? ShieldAlert : UserX}
                  onClick={() => (s === 'ACTIVE' ? setStatus.mutate({ s }) : setConfirm(s))}
                >
                  {s === 'ACTIVE' ? 'Activate' : s === 'SUSPENDED' ? 'Suspend' : 'Block'}
                </Button>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted">Suspended or blocked users cannot sign in. Your reason is stored with the account.</p>
          </section>

          <section>
            <h3 className="mb-3 text-sm font-bold text-ink">Role</h3>
            <div className="flex gap-2">
              <Select value={roleDraft} onChange={(e) => setRoleDraft(e.target.value as UserRole)} disabled={isSelf} aria-label="Role">
                <option value="USER">User</option>
                <option value="ADMIN">Admin</option>
              </Select>
              <Button variant="secondary" disabled={isSelf || roleDraft === u.role} onClick={() => setConfirm('role')}>
                Save
              </Button>
            </div>
          </section>

          <section className="flex items-center justify-between gap-4 rounded-xl border border-line p-4">
            <div>
              <p className="text-sm font-bold text-ink">Email verified</p>
              <p className="text-xs text-muted">Mark verified if the user confirmed their email another way.</p>
            </div>
            <Switch label="Email verified" checked={u.emailVerified} disabled={setVerified.isPending} onChange={(v) => setVerified.mutate(v)} />
          </section>

          <section>
            <Button variant="secondary" icon={KeyRound} onClick={() => setConfirm('reset')}>
              Send password reset email
            </Button>
            <p className="mt-2 text-xs text-muted">Emails a reset link to {u.email}. You never see or set their password.</p>
          </section>

          <p className="text-xs text-muted">Member since {formatDate(u.createdAt)} &middot; {humanize(u.role)}</p>
        </div>
      ) : null}

      <ConfirmDialog
        open={confirm === 'role'}
        tone={roleDraft === 'ADMIN' ? 'danger' : 'primary'}
        title={roleDraft === 'ADMIN' ? 'Make this user an admin?' : 'Remove admin access?'}
        message={roleDraft === 'ADMIN' ? 'Admins can manage every listing, user, review and booking. Only do this for people you trust.' : 'They will lose access to everything in this admin panel.'}
        confirmLabel={roleDraft === 'ADMIN' ? 'Make admin' : 'Remove admin'}
        loading={setRole.isPending}
        onConfirm={() => setRole.mutate(roleDraft)}
        onClose={() => setConfirm(null)}
      />
      <ConfirmDialog
        open={confirm === 'SUSPENDED' || confirm === 'BLOCKED'}
        title={confirm === 'BLOCKED' ? 'Block this user?' : 'Suspend this user?'}
        message={confirm === 'BLOCKED' ? 'They will be signed out and cannot use HamroSpace until you activate the account again.' : 'They cannot sign in until you activate the account again.'}
        confirmLabel={confirm === 'BLOCKED' ? 'Block user' : 'Suspend user'}
        askReason={{ label: 'Reason', required: true, maxLength: 500, placeholder: 'e.g. Repeated fake listings reported by guests.' }}
        loading={setStatus.isPending}
        onConfirm={(reason) => confirm && confirm !== 'role' && confirm !== 'reset' && setStatus.mutate({ s: confirm, reason })}
        onClose={() => setConfirm(null)}
      />
      <ConfirmDialog
        open={confirm === 'reset'}
        tone="primary"
        title="Send a password reset email?"
        message={`A reset link will be emailed to ${u?.email ?? 'the user'}.`}
        confirmLabel="Send email"
        loading={reset.isPending}
        onConfirm={() => reset.mutate()}
        onClose={() => setConfirm(null)}
      />
    </Modal>
  );
}
