import { useQuery } from '@tanstack/react-query';
import {
  Building2,
  CalendarCheck,
  Flag,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Monitor,
  Moon,
  MessageSquareText,
  Package,
  Settings,
  Settings2,
  Sparkles,
  Sun,
  Users,
  Wrench,
  X,
  type LucideIcon,
} from 'lucide-react';
import { Suspense, useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { checkHealth } from '@/api/system';
import { homeServicesApi } from '@/api/homeServices';
import { listingsApi } from '@/api/listings';
import { useAuth } from '@/context/AuthContext';
import { useTheme, type ThemeChoice } from '@/context/ThemeContext';
import { cn } from '@/lib/cn';
import { Avatar } from '@/components/ui/Misc';
import { Spinner } from '@/components/ui/States';
import { Logo } from './Logo';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  badge?: number;
}

export function AppShell() {
  const { user, logout } = useAuth();
  const { choice, setChoice } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [location.pathname]);

  // Listings waiting for review: shown as a badge in the sidebar (same query as the dashboard).
  const pending = useQuery({
    queryKey: ['count', 'listings', 'PENDING'],
    queryFn: () => listingsApi.list({ status: 'PENDING' }, { size: 1 }),
    select: (p) => p.totalElements,
    refetchInterval: 60_000,
  });

  const pendingServices = useQuery({
    queryKey: ['count', 'home-services', 'PENDING'],
    queryFn: () => homeServicesApi.list({ status: 'PENDING' }, { size: 1 }),
    select: (p) => p.totalElements,
    refetchInterval: 60_000,
  });

  const health = useQuery({ queryKey: ['health'], queryFn: checkHealth, refetchInterval: 30_000 });

  const nav: NavItem[] = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/listings', label: 'Listings', icon: Building2, badge: pending.data },
    { to: '/listing-metadata', label: 'Listing Metadata', icon: Settings2 },
    { to: '/users', label: 'Users', icon: Users },
    { to: '/bookings', label: 'Bookings', icon: CalendarCheck },
    { to: '/reviews', label: 'Reviews', icon: MessageSquareText },
    { to: '/amenities', label: 'Amenities', icon: Sparkles },
    { to: '/home-services', label: 'Home Services', icon: Wrench, badge: pendingServices.data },
    { to: '/reports', label: 'Reports', icon: Flag },
    { to: '/broadcasts', label: 'Broadcasts', icon: Megaphone },
    { to: '/app-releases', label: 'App Releases', icon: Package },
    { to: '/settings', label: 'Settings', icon: Settings },
  ];

  const themes: Array<{ value: ThemeChoice; icon: LucideIcon; label: string }> = [
    { value: 'light', icon: Sun, label: 'Light' },
    { value: 'system', icon: Monitor, label: 'System' },
    { value: 'dark', icon: Moon, label: 'Dark' },
  ];

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between px-5">
        <Logo />
        <button className="rounded-lg p-1 text-muted hover:bg-subtle lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu">
          <X className="h-5 w-5" />
        </button>
      </div>
      <nav className="flex-1 space-y-1 px-3 py-2" aria-label="Main">
        {nav.map(({ to, label, icon: Icon, badge }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition',
                isActive ? 'bg-brand-soft text-brand-soft-ink' : 'text-body hover:bg-subtle hover:text-ink',
              )
            }
          >
            <Icon className="h-[18px] w-[18px]" />
            <span className="flex-1">{label}</span>
            {!!badge && badge > 0 && <span className="rounded-full bg-brand px-2 py-0.5 text-[11px] font-bold text-white">{badge}</span>}
          </NavLink>
        ))}
      </nav>
      <div className="border-t border-line p-3">
        <div className="mb-3 flex items-center gap-2 rounded-xl bg-subtle px-3 py-2 text-xs">
          <span className={cn('h-2 w-2 rounded-full', health.isLoading ? 'bg-muted' : health.data?.ok ? 'bg-success' : 'bg-danger')} />
          <span className="font-semibold text-ink">{health.isLoading ? 'Checking API' : health.data?.ok ? 'API online' : 'API unreachable'}</span>
          {health.data?.ok && <span className="ml-auto text-muted">{health.data.latencyMs} ms</span>}
        </div>
        <div className="flex items-center gap-3 px-1">
          <Avatar name={user?.fullName || user?.email} size={36} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-ink">{user?.fullName || 'Admin'}</p>
            <p className="truncate text-xs text-muted">{user?.email}</p>
          </div>
          <button
            onClick={async () => {
              await logout();
              navigate('/login', { replace: true });
            }}
            className="rounded-lg p-2 text-muted hover:bg-subtle hover:text-danger"
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut className="h-[18px] w-[18px]" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-full">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-line bg-surface lg:block">{sidebar}</aside>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} aria-hidden />
          <aside className="absolute inset-y-0 left-0 w-72 bg-surface shadow-pop">{sidebar}</aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-line bg-surface/90 px-4 backdrop-blur sm:px-6">
          <button className="rounded-lg p-2 text-ink hover:bg-subtle lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu">
            <Menu className="h-5 w-5" />
          </button>
          <div className="hidden text-sm text-muted lg:block">
            Signed in as <span className="font-semibold text-ink">{user?.email}</span>
          </div>
          <div className="ml-auto flex items-center rounded-xl bg-subtle p-1" role="group" aria-label="Theme">
            {themes.map(({ value, icon: Icon, label }) => (
              <button
                key={value}
                onClick={() => setChoice(value)}
                aria-label={`${label} theme`}
                aria-pressed={choice === value}
                title={`${label} theme`}
                className={cn('rounded-lg p-1.5 transition', choice === value ? 'bg-surface text-ink shadow-card' : 'text-muted hover:text-ink')}
              >
                <Icon className="h-4 w-4" />
              </button>
            ))}
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:py-8">
          <Suspense
            fallback={
              <div className="flex justify-center py-24">
                <Spinner className="h-7 w-7" />
              </div>
            }
          >
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}
