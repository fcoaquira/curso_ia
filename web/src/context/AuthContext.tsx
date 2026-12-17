import React, { createContext, useContext, useEffect, useState } from 'react';
import { api, clearStoredTokens, getStoredTokens, setStoredTokens } from '../lib/api';
import { UsuarioAdmin } from '../types';

interface AuthContextValue {
  usuario: UsuarioAdmin | null;
  loading: boolean;
  loginWithCredentials: (email: string, clave: string) => Promise<void>;
  loginWithGoogle: (idToken: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [usuario, setUsuario] = useState<UsuarioAdmin | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const { accessToken } = getStoredTokens();
    if (!accessToken) {
      setLoading(false);
      return;
    }
    api
      .get('/api/admin/auth/me')
      .then((res) => setUsuario(res.data.usuario))
      .catch(() => clearStoredTokens())
      .finally(() => setLoading(false));
  }, []);

  async function loginWithCredentials(email: string, clave: string) {
    const res = await api.post('/api/admin/auth/login', { email, clave });
    setStoredTokens(res.data.accessToken, res.data.refreshToken);
    setUsuario(res.data.usuario);
  }

  async function loginWithGoogle(idToken: string) {
    const res = await api.post('/api/admin/auth/google', { idToken });
    setStoredTokens(res.data.accessToken, res.data.refreshToken);
    setUsuario(res.data.usuario);
  }

  function logout() {
    clearStoredTokens();
    setUsuario(null);
  }

  return (
    <AuthContext.Provider
      value={{ usuario, loading, loginWithCredentials, loginWithGoogle, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}
