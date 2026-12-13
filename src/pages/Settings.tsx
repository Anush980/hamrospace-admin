import { useMutation, useQuery } from '@tanstack/react-query';
import { CheckCircle2, KeyRound, LogOut, Monitor, Moon, ServerCog, Sun, type LucideIcon } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { authApi } from '@/api/auth';
import { checkHealth } from '@/api/system';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Field, Input } from '@/components/ui/Fields';
import { Avatar, DetailRow, PageHeader } from '@/components/ui/Misc';
import { Skeleton } from '@/components/ui/States';
import { useAuth } from '@/context/AuthContext';
import { useTheme, type ThemeChoice } from '@/context/ThemeContext';
import { useToast } from '@/context/ToastContext';
import { API_BASE, ApiError } from '@/lib/api';
import { cn } from '@/lib/cn';
import { formatDate } from '@/lib/format';
import { loadSession, saveSession } from '@/lib/tokenStore';

export default function Settings() {
  const { user, logout } = useAuth();
  const { choice, setChoice } = useTheme();
  const toast = useToast();
  const navigate = useNavigate();

  const me = useQuery({ queryKey: ['me'], queryFn: authApi.me });
  const health = useQuery({ queryKey: ['health'], queryFn: checkHealth });

  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);

  const change = useMutation({
    mutationFn: () => authApi.changePassword(current, next),
    onSuccess: (res) => {
      // The server issues fresh tokens after a password change.
      const s = loadSession();
      if (s) saveSession({ ...s, accessToken: res.accessToken, refreshToken: res.refreshToken });
      toast.success('Password changed.');
      setCurrent('');
      setNext('');
      setConfirm('');
      setError(null);
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : 'Could not change the password.'),
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (next.length < 8 || next.length > 50) return setError('The new password must be 8 to 50 characters.');
    if (next !== confirm) return setError('The new passwords do not match.');
    if (next === current) return setError('Choose a password that is different from the current one.');
    change.mutate();
  }

  const themes: Array<{ value: ThemeChoice; label: string; icon: LucideIcon }> = [
    { value: 'light', label: 'Light', icon: Sun },
    { value: 'dark', label: 'Dark', icon: Moon },
    { value: 'system', label: 'System', icon: Monitor },
  ];

  return (
    <>
      <PageHeader title="Settings" subtitle="Your admin account, appearance and connection details." />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Your account" />
          <div className="p-5">
            <div className="flex items-center gap-4">
              <Avatar name={user?.fullName || user?.email} size={56} />
              <div className="min-w-0">
                <p className="truncate text-base font-bold text-ink">{user?.fullName || 'Admin'}</p>
                <p className="truncate text-sm text-muted">{user?.email}</p>
              </div>
            </div>
            {me.isLoading ? (
              <Skeleton className="mt-5 h-24" />
            ) : me.data ? (
              <dl className="mt-4">
                <DetailRow label="Role">Administrator</DetailRow>
                <DetailRow label="Phone">{me.data.phoneNumber || '-'}</DetailRow>
                <DetailRow label="Email verified">{me.data.isEmailVerified ? 'Yes' : 'No'}</DetailRow>
                <DetailRow label="Member since">{formatDate(me.data.createdAt)}</DetailRow>
              </dl>
            ) : null}
            <Button
              variant="secondary"
              icon={LogOut}
              className="mt-5"
              onClick={async () => {
                await logout();
                navigate('/login', { replace: true });
              }}
            >
              Sign out
            </Button>
          </div>
        </Card>

        <Card>
          <CardHeader title="Change password" subtitle="You stay signed in on this device." />
          <form onSubmit={submit} className="space-y-4 p-5" noValidate>
            {error && <p className="rounded-xl border border-danger/30 bg-danger-soft p-3 text-sm text-danger">{error}</p>}
            <Field label="Current password">
              <Input type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
            </Field>
            <Field label="New password" hint="8 to 50 characters.">
              <Input type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
            </Field>
            <Field label="Confirm new password">
              <Input type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            </Field>
            <Button type="submit" icon={KeyRound} loading={change.isPending} disabled={!current || !next || !confirm}>
              Update password
            </Button>
          </form>
        </Card>

        <Card>
          <CardHeader title="Appearance" />
          <div className="grid grid-cols-3 gap-3 p-5">
            {themes.map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                onClick={() => setChoice(value)}
                aria-pressed={choice === value}
                className={cn('flex flex-col items-center gap-2 rounded-xl border p-4 text-sm font-semibold transition', choice === value ? 'border-accent bg-brand-soft text-brand-soft-ink' : 'border-line text-body hover:bg-subtle')}
              >
                <Icon className="h-5 w-5" />
                {label}
              </button>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader title="Connection" subtitle="Where this admin panel sends its requests" />
          <dl className="px-5 py-2">
            <DetailRow label="API address">
              <span className="break-all font-mono text-xs font-medium">{API_BASE}</span>
            </DetailRow>
            <DetailRow label="API status">
              {health.isLoading ? (
                'Checking'
              ) : health.data?.ok ? (
                <span className="inline-flex items-center gap-1.5 text-success">
                  <CheckCircle2 className="h-4 w-4" /> Online, {health.data.latencyMs} ms
                </span>
              ) : (
                <span className="text-danger">Unreachable</span>
              )}
            </DetailRow>
            <DetailRow label="Version">0.1.0</DetailRow>
          </dl>
          <div className="flex items-start gap-2 border-t border-line px-5 py-3 text-xs text-muted">
            <ServerCog className="mt-0.5 h-4 w-4 shrink-0" />
            Change the address in the .env file (VITE_API_BASE_URL), then restart or rebuild.
          </div>
        </Card>
      </div>
    </>
  );
}
