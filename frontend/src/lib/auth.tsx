import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, tokenStore } from './api';
import type { Admin, Customer, Role } from './types';

interface AuthState {
  loading: boolean;
  role: Role | null;
  user: Customer | Admin | null;
  customer: Customer | null;
  admin: Admin | null;
  login: (email: string, password: string, asAdmin?: boolean) => Promise<Role>;
  signup: (b: { name: string; email: string; password: string; phone: string; organization?: string }) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  setCustomer: (c: Customer) => void;
}

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [role, setRole] = useState<Role | null>(null);
  const [user, setUser] = useState<Customer | Admin | null>(null);

  const clear = useCallback(() => {
    tokenStore.clear();
    setRole(null);
    setUser(null);
  }, []);

  const refresh = useCallback(async () => {
    if (!tokenStore.get()) { setLoading(false); return; }
    try {
      const me = await api.auth.me();
      setRole(me.role);
      setUser(me.user);
    } catch {
      clear();
    } finally {
      setLoading(false);
    }
  }, [clear]);

  useEffect(() => { void refresh(); }, [refresh]);

  useEffect(() => {
    const onUnauth = () => clear();
    window.addEventListener('pm:unauthorized', onUnauth);
    return () => window.removeEventListener('pm:unauthorized', onUnauth);
  }, [clear]);

  const value = useMemo<AuthState>(() => ({
    loading,
    role,
    user,
    customer: role === 'customer' ? (user as Customer) : null,
    admin: role === 'admin' ? (user as Admin) : null,
    async login(email, password, asAdmin) {
      const r = asAdmin ? await api.auth.adminLogin(email, password) : await api.auth.login(email, password);
      tokenStore.set(r.token);
      setRole(r.role);
      setUser(r.user);
      return r.role;
    },
    async signup(b) {
      const r = await api.auth.signup(b);
      tokenStore.set(r.token);
      setRole(r.role);
      setUser(r.user);
    },
    async logout() {
      try { await api.auth.logout(); } catch { /* token may already be invalid */ }
      clear();
    },
    refresh,
    setCustomer: (c) => setUser(c),
  }), [loading, role, user, clear, refresh]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth outside AuthProvider');
  return v;
}
