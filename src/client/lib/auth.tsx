import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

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
  signInAsTier: async () => {},
  signOut: async () => {},
  toggleWatchlist: async () => {},
  refreshAuth: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [authenticated, setAuthenticated] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [dailyCopilotLimit, setDailyCopilotLimit] = useState(0);
  const [dailyCopilotUsed, setDailyCopilotUsed] = useState(0);
  const [geminiEnabled, setGeminiEnabled] = useState(false);
  const [watchlistFigis, setWatchlistFigis] = useState<Set<string>>(new Set());

  const refreshAuth = useCallback(async () => {
    try {
      const meRes = await fetch('/api/auth/me');
      const me = (await meRes.json()) as {
        authenticated?: boolean;
        user?: AuthUser | null;
        dailyCopilotLimit?: number;
        dailyCopilotUsed?: number;
        geminiEnabled?: boolean;
      };

      const isAuthed = Boolean(me.authenticated);
      setAuthenticated(isAuthed);
      setUser(me.user ?? null);
      setDailyCopilotLimit(me.dailyCopilotLimit ?? 0);
      setDailyCopilotUsed(me.dailyCopilotUsed ?? 0);
      setGeminiEnabled(Boolean(me.geminiEnabled));

      if (isAuthed) {
        const wlRes = await fetch('/api/watchlist');
        const wl = (await wlRes.json()) as { figis?: string[] };
        setWatchlistFigis(new Set(wl.figis ?? []));
      } else {
        setWatchlistFigis(new Set());
      }
    } catch {
      // ignore initial offline errors
    }
  }, []);

  useEffect(() => {
    void refreshAuth();
  }, [refreshAuth]);

  const signInAsTier = async (tier: 'free' | 'pro') => {
    const email = tier === 'pro' ? 'pro.analyst@valueprism.app' : 'free.member@valueprism.app';
    const displayName = tier === 'pro' ? 'Pro Analyst' : 'Free Member';
    await fetch('/api/auth/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, displayName, tier }),
    });
    await refreshAuth();
  };

  const signOut = async () => {
    await fetch('/api/auth/session', { method: 'DELETE' });
    await refreshAuth();
  };

  const toggleWatchlist = async (figi: string) => {
    if (!authenticated) {
      await signInAsTier('free');
    }
    const isSaved = watchlistFigis.has(figi);
    const res = await fetch(`/api/watchlist/${encodeURIComponent(figi)}`, {
      method: isSaved ? 'DELETE' : 'POST',
    });
    if (res.ok) {
      const data = (await res.json()) as { figis?: string[] };
      setWatchlistFigis(new Set(data.figis ?? []));
    }
  };

  return (
    <AuthContext.Provider
      value={{
        authenticated,
        user,
        dailyCopilotLimit,
        dailyCopilotUsed,
        geminiEnabled,
        watchlistFigis,
        signInAsTier,
        signOut,
        toggleWatchlist,
        refreshAuth,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
