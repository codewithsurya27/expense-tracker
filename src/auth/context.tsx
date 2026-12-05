import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getCurrentSession, Session, signOut as signOutService } from './service';

interface AuthContextValue {
  ready: boolean;
  session: Session | null;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);

  const refresh = useCallback(async () => {
    try {
      setSession(await getCurrentSession());
    } catch (err) {
      console.error('Could not load session:', err);
      setSession(null);
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const signOut = useCallback(async () => {
    await signOutService();
    setSession(null);
  }, []);

  return (
    <AuthContext.Provider value={{ ready, session, refresh, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
