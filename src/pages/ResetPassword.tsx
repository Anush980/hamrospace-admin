import { ArrowLeft, CheckCircle2, KeyRound, Mail, ShieldCheck, TriangleAlert } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { authApi } from '@/api/auth';
import { Logo } from '@/components/layout/Logo';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Field, Input } from '@/components/ui/Fields';
import { ApiError } from '@/lib/api';

export default function ResetPassword() {
  const [params] = useSearchParams();
  const [email, setEmail] = useState(params.get('email') ?? '');
  const [token, setToken] = useState(params.get('token') ?? '');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!email.trim()) return setError('Enter your account email.');
    if (!token.trim()) return setError('Enter the reset code from your email.');
    if (password.length < 8 || password.length > 50) return setError('The new password must be 8 to 50 characters.');
    if (password !== confirm) return setError('The new passwords do not match.');
    setBusy(true);
    try {
      await authApi.resetPassword(email.trim(), token.trim(), password);
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not reset the password.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-full items-center justify-center px-6 py-12">
      <Card className="w-full max-w-md p-7">
        <div className="mb-7"><Logo /></div>
        <h1 className="text-2xl font-extrabold tracking-tight text-ink">Reset password</h1>
        <p className="mt-2 text-sm text-muted">Enter the code we emailed you and choose a new password.</p>

        {done ? (
          <div className="mt-6 space-y-4" role="status">
            <div className="flex items-start gap-2.5 rounded-xl border border-success/30 bg-success-soft p-3 text-sm text-success">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>Your password has been changed. You can sign in with your new password.</span>
            </div>
            <Link to="/login" className="block">
              <Button className="w-full" icon={ShieldCheck}>Back to sign in</Button>
            </Link>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
            {error && (
              <div className="flex items-start gap-2.5 rounded-xl border border-danger/30 bg-danger-soft p-3 text-sm text-danger" role="alert">
                <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
            <Field label="Email">
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                <Input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="pl-10" placeholder="admin@hamrospace.com" />
              </div>
            </Field>
            <Field label="Reset code" hint="The one-time code from the password reset email.">
              <Input autoComplete="one-time-code" required value={token} onChange={(e) => setToken(e.target.value)} placeholder="6-digit code" />
            </Field>
            <Field label="New password" hint="8 to 50 characters.">
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                <Input type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} className="pl-10" />
              </div>
            </Field>
            <Field label="Confirm new password">
              <Input type="password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            </Field>
            <Button type="submit" loading={busy} disabled={!email.trim() || !token.trim() || !password || !confirm} className="w-full">
              Reset password
            </Button>
            <div className="flex items-center justify-between text-xs font-semibold">
              <Link to="/login" className="inline-flex items-center gap-1.5 text-muted hover:text-ink"><ArrowLeft className="h-3.5 w-3.5" /> Back to sign in</Link>
              <Link to="/forgot-password" className="text-accent hover:underline">Request a new code</Link>
            </div>
          </form>
        )}
      </Card>
    </div>
  );
}
