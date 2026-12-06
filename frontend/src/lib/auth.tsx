import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, setUnauthorizedHandler, tokenStore } from './api';
import type { AppConfig, User } from './types';
import { useI18n } from '../i18n';

interface AuthState {
  user: User | null;
  config: AppConfig | null;
  reloadConfig: () => Promise<void>;
  ready: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
}
const Ctx = createContext<AuthState>(null as unknown as AuthState);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [config, setConfig] = useState<AppConfig | null>(null);

  const reloadConfig = async () => {
    if (tokenStore.get()) setConfig(await api.get<AppConfig>('/config'));
  };
  const { setLang } = useI18n();

  const clear = () => { tokenStore.clear(); setUser(null); setConfig(null); };

  useEffect(() => {
    setUnauthorizedHandler(clear);
    if (!tokenStore.get()) { setReady(true); return; }
    api.get<{ user: User }>('/auth/me')
      .then((r) => setUser(r.user))
      .then(() => api.get<AppConfig>('/config').then(setConfig))
      .catch(clear)
      .finally(() => setReady(true));
  }, []);

  const login = async (email: string, password: string) => {
    const r = await api.post<{ token: string; user: User }>('/auth/login', { email, password });
    if (!r || typeof r.token !== 'string' || r.token === '') throw new Error('no session token');
    tokenStore.set(r.token);
    setUser(r.user);
    setConfig(await api.get<AppConfig>('/config'));
    setLang(r.user.language);
  };

  const logout = () => {
    api.post('/auth/logout').catch(() => undefined);
    clear();
  };

  return <Ctx.Provider value={{ user, config, reloadConfig, ready, login, logout }}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
