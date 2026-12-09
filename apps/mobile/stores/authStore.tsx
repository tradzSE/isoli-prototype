import React, { createContext, useContext, useEffect, useState } from 'react';
import type { AuthResponse, PublicUser } from '@isoli/shared';
import {
  authApi,
  clearTokens,
  getAccessToken,
  getRefreshToken,
  saveTokens,
} from '../services/api';

interface AuthContextValue {
  user: PublicUser | null;
  loading: boolean;
  setSession: (auth: AuthResponse) => Promise<void>;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const token = await getAccessToken();
        if (token) {
          const res = await authApi.getMe();
          setUser(res.user);
        }
      } catch {
        await clearTokens();
        setUser(null);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  async function setSession(auth: AuthResponse) {
    await saveTokens(auth.tokens.accessToken, auth.tokens.refreshToken);
    setUser(auth.user);
  }

  async function refreshProfile() {
    const res = await authApi.getMe();
    setUser(res.user);
  }

  async function signOut() {
    const refreshToken = await getRefreshToken();
    if (refreshToken) {
      await authApi.logout(refreshToken).catch(() => undefined);
    }
    await clearTokens();
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, loading, setSession, refreshProfile, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
