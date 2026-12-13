import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { authApi } from '@/api/auth';
import { ApiError, setAuthLostHandler } from '@/lib/api';
import { clearSession, loadSession, saveSession } from '@/lib/tokenStore';

export interface AdminUserInfo {
  email: string;
  fullName: string;
  role: string;
}

interface AuthValue {
  user: AdminUserInfo | null;
  /** 'loading' while a saved session is being checked on page load */
  status: 'loading' | 'authed' | 'anon';
  login: (email: string, password: string, remember: boolean) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<AdminUserInfo | null>(null);
  const [status, setStatus] = useState<AuthValue['status']>('loading');

  const drop = useCallback(() => {
    clearSession();
    queryClient.clear();
    setUser(null);
    setStatus('anon');
  }, [queryClient]);

  // An expired session (refresh failed) sends the admin back to login.
  useEffect(() => {
    setAuthLostHandler(drop);
    return () => setAuthLostHandler(null);
  }, [drop]);

  // Restore a saved session and confirm it still belongs to an admin.
  useEffect(() => {
    const session = loadSession();
    if (!session) {
      setStatus('anon');
      return;
    }
    if (session.user.role !== 'ADMIN') {
      drop();
      return;
    }
    let cancelled = false;
    authApi
      .me()
      .then((me) => {
        if (cancelled) return;
        if (me.role !== 'ADMIN') return drop();
        setUser({ email: me.email, fullName: me.fullName ?? session.user.fullName, role: me.role });
        setStatus('authed');
      })
      .catch((e) => {
        if (cancelled) return;
        // Server unreachable: keep the session and let pages show their own errors.
        if (e instanceof ApiError && e.status === 0) {
          setUser(session.user);
          setStatus('authed');
        } else {
          drop();
        }
      });
    return () => {
      cancelled = true;
    };
  }, [drop]);

  const login = useCallback(async (email: string, password: string, remember: boolean) => {
    const res = await authApi.login(email.trim(), password, remember);
    if (res.role !== 'ADMIN') {
      throw new ApiError('This account is not an administrator.', 403);
    }
    saveSession({
      accessToken: res.accessToken,
      refreshToken: res.refreshToken,
      user: { email: res.email, fullName: res.fullName, role: res.role },
      persist: remember,
    });
    setUser({ email: res.email, fullName: res.fullName, role: res.role });
    setStatus('authed');
  }, []);

  const logout = useCallback(async () => {
    const session = loadSession();
    if (session) {
      try {
        await authApi.logout(session.refreshToken);
      } catch {
        /* signing out locally is enough */
      }
    }
    drop();
  }, [drop]);

  const value = useMemo(() => ({ user, status, login, logout }), [user, status, login, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
