import React, { createContext, useContext, useEffect, useState } from 'react';
import { apiFetch, setCsrfToken } from '../lib/api';

export interface PortalUser {
  id: string;
  email: string;
  phone: string | null;
  full_name: string;
  role: 'ADMIN' | 'PARENT';
  must_change_password: number;
}

interface AuthContextValue {
  user: PortalUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<PortalUser>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<PortalUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = async () => {
    try {
      const res = await apiFetch<{ authenticated: boolean; csrfToken?: string; user?: PortalUser }>('/auth/me');
      if (res.authenticated && res.user) {
        if (res.csrfToken) setCsrfToken(res.csrfToken);
        setUser(res.user);
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refresh();
  }, []);

  const login = async (email: string, password: string) => {
    const res = await apiFetch<{ csrfToken: string; user: PortalUser }>('/auth/login', {
      method: 'POST',
      json: { email, password }
    });
    setCsrfToken(res.csrfToken);
    setUser(res.user);
    return res.user;
  };

  const logout = async () => {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } catch {}
    setCsrfToken('');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, refresh }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('AuthProvider eksik');
  return ctx;
}
