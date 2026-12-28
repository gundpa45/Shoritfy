import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { API_URL } from './api';
import { AuthContext, type AuthUser } from './auth-context';

const TOKEN_KEY = 'shortify_token';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  });
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState<boolean>(Boolean(token));

  const persistToken = useCallback((nextToken: string | null) => {
    setToken(nextToken);
    try {
      if (nextToken) localStorage.setItem(TOKEN_KEY, nextToken);
      else localStorage.removeItem(TOKEN_KEY);
    } catch {
      // ignore storage failures
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const activeToken = (() => {
      try {
        return localStorage.getItem(TOKEN_KEY);
      } catch {
        return token;
      }
    })();

    if (!activeToken) {
      setUser(null);
      setLoading(false);
      return;
    }

    try {
      const res = await fetch(`${API_URL}/api/v1/me`, {
        headers: { Authorization: `Bearer ${activeToken}` },
      });
      if (!res.ok) {
        persistToken(null);
        setUser(null);
      } else {
        const body = (await res.json()) as { success: boolean; user?: AuthUser };
        setUser(body.user ?? null);
      }
    } catch {
      // keep token if backend is temporarily waking up
    } finally {
      setLoading(false);
    }
  }, [persistToken, token]);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await fetch(`${API_URL}/api/v1/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.token) {
        throw new Error(body?.error || 'Invalid email or password.');
      }
      persistToken(body.token);
      setUser(body.user ?? null);
    },
    [persistToken],
  );

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      const res = await fetch(`${API_URL}/api/v1/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.token) {
        throw new Error(body?.error || 'Could not create account.');
      }
      persistToken(body.token);
      setUser(body.user ?? null);
    },
    [persistToken],
  );

const loginWithGoogle = useCallback(
  async (code: string) => {
    const res = await fetch(`${API_URL}/api/v1/google`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({ code }),
    });

    const body = await res.json().catch(() => null);

    if (!res.ok || !body?.token) {
      throw new Error(
        body?.error || 'Google authentication failed.'
      );
    }

    persistToken(body.token);
    setUser(body.user ?? null);
  },
  [persistToken],
);
  const logout = useCallback(() => {
    persistToken(null);
    setUser(null);
  }, [persistToken]);

  return (
  <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        login,
        register,
        loginWithGoogle,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
