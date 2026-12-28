import { ArrowLeft, CheckCircle2, Mail, ShieldCheck, TriangleAlert } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authApi } from '@/api/auth';
import { Logo } from '@/components/layout/Logo';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Field, Input } from '@/components/ui/Fields';
import { ApiError } from '@/lib/api';

export default function ForgotPassword() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await authApi.forgotPassword(email.trim());
      setSent(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not request a password reset.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-full items-center justify-center px-6 py-12">
      <Card className="w-full max-w-md p-7">
        <div className="mb-7"><Logo /></div>
        <h1 className="text-2xl font-extrabold tracking-tight text-ink">Forgot password</h1>
        <p className="mt-2 text-sm text-muted">Enter your administrator email and we&apos;ll send a reset code.</p>

        {sent ? (
          <div className="mt-6 space-y-4" role="status">
            <div className="flex items-start gap-2.5 rounded-xl border border-success/30 bg-success-soft p-3 text-sm text-success">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>If an account exists for <strong>{email.trim()}</strong>, a reset code has been sent.</span>
            </div>
            <Button className="w-full" icon={ShieldCheck} onClick={() => navigate(`/reset-password?email=${encodeURIComponent(email.trim())}`)}>
              Enter reset code
            </Button>
            <Link to="/login" className="flex items-center justify-center gap-1.5 text-xs font-semibold text-muted hover:text-ink">
              <ArrowLeft className="h-3.5 w-3.5" /> Back to sign in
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
                <Input type="email" autoComplete="email" autoFocus required value={email} onChange={(e) => setEmail(e.target.value)} className="pl-10" placeholder="admin@hamrospace.com" />
              </div>
            </Field>
            <Button type="submit" loading={busy} disabled={!email.trim()} className="w-full">Send reset code</Button>
            <Link to="/login" className="flex items-center justify-center gap-1.5 text-xs font-semibold text-muted hover:text-ink">
              <ArrowLeft className="h-3.5 w-3.5" /> Back to sign in
            </Link>
          </form>
        )}
      </Card>
    </div>
  );
}
