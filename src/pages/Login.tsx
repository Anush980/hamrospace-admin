import { Eye, EyeOff, Lock, Mail, ShieldCheck, TriangleAlert } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Logo } from '@/components/layout/Logo';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Fields';
import { Spinner } from '@/components/ui/States';
import { useAuth } from '@/context/AuthContext';
import { ApiError } from '@/lib/api';

export default function Login() {
  const { status, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [remember, setRemember] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (status === 'loading') {
    return (
      <div className="flex h-full items-center justify-center">
        <Spinner className="h-7 w-7" />
      </div>
    );
  }
  if (status === 'authed') return <Navigate to={from} replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await login(email, password, remember);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not sign in. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-full lg:grid-cols-[1.05fr_1fr]">
      <div className="relative hidden overflow-hidden bg-brand lg:block">
        <div className="absolute -left-24 -top-24 h-96 w-96 rounded-full bg-white/10" />
        <div className="absolute -bottom-32 -right-20 h-[28rem] w-[28rem] rounded-full bg-black/10" />
        <div className="relative flex h-full flex-col justify-between p-12 text-white">
          <div className="flex items-center gap-3">
            <svg viewBox="10 0 80 98" width="36" height="44" aria-hidden>
              <path fill="#fff" d="M50 94C50 94 16 62 16 38a34 34 0 0 1 68 0C84 62 50 94 50 94Z" />
              <path fill="#C8102E" d="M50 22 71 39h-5v18H34V39h-5Z" />
              <rect x="45.5" y="43" width="9" height="14" rx="1.5" fill="#fff" />
            </svg>
            <span className="text-2xl font-extrabold tracking-tight">HamroSpace</span>
          </div>
          <div>
            <ShieldCheck className="mb-5 h-10 w-10 opacity-90" />
            <h2 className="max-w-md text-4xl font-extrabold leading-tight tracking-tight">Run the marketplace with confidence.</h2>
            <p className="mt-4 max-w-md text-base text-white/80">Review listings, look after users, handle reviews and keep every booking on track from one place.</p>
          </div>
          <p className="text-sm text-white/60">Administrator access only.</p>
        </div>
      </div>

      <div className="flex items-center justify-center px-6 py-12">
        <form onSubmit={submit} className="w-full max-w-sm" noValidate>
          <div className="mb-8 lg:hidden">
            <Logo />
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-ink">Sign in</h1>
          <p className="mt-2 text-sm text-muted">Use your administrator account to continue.</p>

          {error && (
            <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-danger/30 bg-danger-soft p-3 text-sm text-danger" role="alert">
              <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="mt-6 space-y-4">
            <Field label="Email">
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                <Input type="email" autoComplete="username" autoFocus required value={email} onChange={(e) => setEmail(e.target.value)} className="pl-10" placeholder="admin@hamrospace.com" />
              </div>
            </Field>
            <Field label="Password">
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                <Input type={show ? 'text' : 'password'} autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className="pl-10 pr-11" placeholder="Your password" />
                <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-muted hover:text-ink" aria-label={show ? 'Hide password' : 'Show password'}>
                  {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </Field>
            <div className="flex justify-end">
              <Link to="/forgot-password" className="text-xs font-semibold text-accent hover:underline">
                Forgot password?
              </Link>
            </div>
            <label className="flex cursor-pointer items-center gap-2.5 text-sm text-body">
              <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="h-4 w-4 rounded border-edge accent-[rgb(var(--brand))]" />
              Keep me signed in on this device
            </label>
          </div>

          <Button type="submit" loading={busy} disabled={!email || !password} className="mt-6 w-full">
            Sign in
          </Button>
          <p className="mt-6 text-center text-xs text-muted">Not signed in on shared computers: leave the box above unchecked and the session ends when you close the tab.</p>
        </form>
      </div>
    </div>
  );
}
