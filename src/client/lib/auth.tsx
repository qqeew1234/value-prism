import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { fetchJson } from './api';

export interface AuthUser {
  userId: string;
  email: string;
  displayName: string;
  tier: 'free' | 'pro';
}

interface AuthContextValue {
  authenticated: boolean;
  user: AuthUser | null;
  dailyCopilotLimit: number;
  dailyCopilotUsed: number;
  geminiEnabled: boolean;
  watchlistFigis: Set<string>;
  /** Last auth/watchlist request failure message, surfaced instead of failing silently. */
  authError: string | null;
  signInAsTier: (tier: 'free' | 'pro') => Promise<void>;
  signOut: () => Promise<void>;
  toggleWatchlist: (figi: string) => Promise<void>;
  refreshAuth: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  authenticated: false,
  user: null,
  dailyCopilotLimit: 0,
  dailyCopilotUsed: 0,
  geminiEnabled: false,
  watchlistFigis: new Set(),
  authError: null,
  signInAsTier: async () => {},
  signOut: async () => {},
  toggleWatchlist: async () => {},
  refreshAuth: async () => {},
});

interface MeResponse {
  authenticated?: boolean;
  user?: AuthUser | null;
  dailyCopilotLimit?: number;
  dailyCopilotUsed?: number;
  geminiEnabled?: boolean;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [authenticated, setAuthenticated] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [dailyCopilotLimit, setDailyCopilotLimit] = useState(0);
  const [dailyCopilotUsed, setDailyCopilotUsed] = useState(0);
  const [geminiEnabled, setGeminiEnabled] = useState(false);
  const [watchlistFigis, setWatchlistFigis] = useState<Set<string>>(new Set());
  const [authError, setAuthError] = useState<string | null>(null);

  const refreshAuth = useCallback(async () => {
    try {
      const me = await fetchJson<MeResponse>('/api/auth/me');
      const isAuthed = Boolean(me.authenticated);
      setAuthenticated(isAuthed);
      setUser(me.user ?? null);
      setDailyCopilotLimit(me.dailyCopilotLimit ?? 0);
      setDailyCopilotUsed(me.dailyCopilotUsed ?? 0);
      setGeminiEnabled(Boolean(me.geminiEnabled));
      setAuthError(null);

      if (isAuthed) {
        const wl = await fetchJson<{ figis?: string[] }>('/api/watchlist');
        setWatchlistFigis(new Set(wl.figis ?? []));
      } else {
        setWatchlistFigis(new Set());
      }
    } catch (err) {
      // Surface connectivity/auth failures instead of silently staying a guest.
      setAuthError(err instanceof Error ? err.message : 'Unable to reach the session service.');
    }
  }, []);

  useEffect(() => {
    void refreshAuth();
  }, [refreshAuth]);

  const signInAsTier = useCallback(
    async (tier: 'free' | 'pro') => {
      const email = tier === 'pro' ? 'pro.analyst@valueprism.app' : 'free.member@valueprism.app';
      const displayName = tier === 'pro' ? 'Pro Analyst' : 'Free Member';
      try {
        await fetchJson('/api/auth/session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, displayName, tier }),
        });
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Sign-in failed.');
        return;
      }
      await refreshAuth();
    },
    [refreshAuth],
  );

  const signOut = useCallback(async () => {
    try {
      await fetchJson('/api/auth/session', { method: 'DELETE' });
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-out failed.');
      return;
    }
    await refreshAuth();
  }, [refreshAuth]);

  const toggleWatchlist = useCallback(
    async (figi: string) => {
      try {
        if (!authenticated) {
          await signInAsTier('free');
        }
        const isSaved = watchlistFigis.has(figi);
        const data = await fetchJson<{ figis?: string[] }>(`/api/watchlist/${encodeURIComponent(figi)}`, {
          method: isSaved ? 'DELETE' : 'POST',
        });
        setWatchlistFigis(new Set(data.figis ?? []));
        setAuthError(null);
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Watchlist update failed.');
      }
    },
    [authenticated, signInAsTier, watchlistFigis],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      authenticated,
      user,
      dailyCopilotLimit,
      dailyCopilotUsed,
      geminiEnabled,
      watchlistFigis,
      authError,
      signInAsTier,
      signOut,
      toggleWatchlist,
      refreshAuth,
    }),
    [
      authenticated,
      user,
      dailyCopilotLimit,
      dailyCopilotUsed,
      geminiEnabled,
      watchlistFigis,
      authError,
      signInAsTier,
      signOut,
      toggleWatchlist,
      refreshAuth,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
