export interface Session {
  accessToken: string;
  refreshToken: string;
  user: { email: string; fullName: string; role: string };
  /** true = survives closing the browser (localStorage); false = this tab only (sessionStorage) */
  persist: boolean;
}

const KEY = 'hs-admin-session';

export function loadSession(): Session | null {
  try {
    const raw = localStorage.getItem(KEY) ?? sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

export function saveSession(session: Session): void {
  clearSession();
  (session.persist ? localStorage : sessionStorage).setItem(KEY, JSON.stringify(session));
}

export function clearSession(): void {
  localStorage.removeItem(KEY);
  sessionStorage.removeItem(KEY);
}
