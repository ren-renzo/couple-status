import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import {
  fetchWithToken, SessionUnauthorizedError, verifySession, type ProtectedPath, type VerifiedSession,
} from './session.service';
import { deleteToken, readToken, saveToken } from './session.storage';

type SessionState =
  | { status: 'checking' | 'signed-out' | 'restore-error' | 'logout-error' }
  | ({ status: 'signed-in' } & VerifiedSession);

interface AuthContextValue {
  session: SessionState;
  establishSession: (token: string) => Promise<void>;
  restoreSession: () => Promise<void>;
  signOut: () => Promise<void>;
  authenticatedFetch: (path: ProtectedPath, options?: RequestInit) => Promise<Response>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<SessionState>({ status: 'checking' });
  const tokenRef = useRef<string | null>(null);
  const attemptRef = useRef(0);

  const signOut = useCallback(async () => {
    const attempt = ++attemptRef.current;
    tokenRef.current = null;
    setSession({ status: 'checking' });
    try {
      await deleteToken();
      if (attempt === attemptRef.current) setSession({ status: 'signed-out' });
    } catch {
      if (attempt === attemptRef.current) setSession({ status: 'logout-error' });
    }
  }, []);

  const restoreSavedSession = useCallback(() => {
    const attempt = ++attemptRef.current;
    tokenRef.current = null;
    return readToken().then(async (savedToken) => {
      if (attempt !== attemptRef.current) return;
      if (!savedToken) {
        setSession({ status: 'signed-out' });
        return;
      }
      const verified = await verifySession(savedToken);
      if (attempt !== attemptRef.current) return;
      tokenRef.current = savedToken;
      setSession({ status: 'signed-in', ...verified });
    }).catch(async (error) => {
      if (attempt !== attemptRef.current) return;
      if (error instanceof SessionUnauthorizedError) {
        await signOut();
      } else {
        setSession({ status: 'restore-error' });
      }
    });
  }, [signOut]);

  useEffect(() => {
    void restoreSavedSession();
    return () => { attemptRef.current += 1; };
  }, [restoreSavedSession]);

  async function restoreSession() {
    setSession({ status: 'checking' });
    await restoreSavedSession();
  }

  async function establishSession(token: string) {
    const attempt = ++attemptRef.current;
    const verified = await verifySession(token);
    if (attempt !== attemptRef.current) return;
    try {
      await saveToken(token);
    } catch {
      throw new Error('Could not securely save your session. Try again.');
    }
    if (attempt !== attemptRef.current) return;
    tokenRef.current = token;
    setSession({ status: 'signed-in', ...verified });
  }

  const expiresAt = session.status === 'signed-in' ? session.expiresAt : null;
  useEffect(() => {
    if (expiresAt === null) return;
    const timeout = setTimeout(() => void signOut(), Math.max(0, expiresAt - Date.now()));
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active' && Date.now() >= expiresAt) void signOut();
    });
    return () => {
      clearTimeout(timeout);
      subscription.remove();
    };
  }, [expiresAt, signOut]);

  async function authenticatedFetch(path: ProtectedPath, options?: RequestInit) {
    const token = tokenRef.current;
    if (!token || expiresAt === null) throw new SessionUnauthorizedError();
    if (Date.now() >= expiresAt) {
      await signOut();
      throw new SessionUnauthorizedError();
    }
    const attempt = attemptRef.current;
    const response = await fetchWithToken(path, token, options);
    if (response.status === 401) {
      if (attempt === attemptRef.current) await signOut();
      throw new SessionUnauthorizedError();
    }
    if (attempt !== attemptRef.current) throw new SessionUnauthorizedError();
    return response;
  }

  return (
    <AuthContext.Provider value={{ session, establishSession, restoreSession, signOut, authenticatedFetch }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider.');
  return context;
}
