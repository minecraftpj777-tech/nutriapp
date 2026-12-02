import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { ApiError, request, type Me } from "./api";
import { deleteItem, getItem, setItem } from "./storage";

const KEY = "nutriapp_token";

interface AuthState {
  ready: boolean;
  token: string | null;
  me: Me | null;
  login: (email: string, password: string) => Promise<void>;
  register: (code: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<void>;
  /** Hace una petición autenticada; si el token caduca, cierra sesión. */
  api: <T>(path: string, opts?: { method?: "GET" | "POST"; body?: unknown }) => Promise<T>;
}

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [me, setMe] = useState<Me | null>(null);

  const logout = useCallback(async () => {
    await deleteItem(KEY);
    setToken(null);
    setMe(null);
  }, []);

  const loadMe = useCallback(
    async (t: string) => {
      try {
        setMe(await request<Me>("/api/mobile/me", { token: t }));
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) await logout();
        else throw e;
      }
    },
    [logout],
  );

  useEffect(() => {
    (async () => {
      const t = await getItem(KEY);
      if (t) {
        setToken(t);
        try {
          await loadMe(t);
        } catch {
          // sin conexión: se reintentará al usar la app
        }
      }
      setReady(true);
    })();
  }, [loadMe]);

  const start = useCallback(
    async (t: string) => {
      await setItem(KEY, t);
      setToken(t);
      await loadMe(t);
    },
    [loadMe],
  );

  const value = useMemo<AuthState>(
    () => ({
      ready,
      token,
      me,
      login: async (email, password) => {
        const r = await request<{ token: string }>("/api/mobile/login", { method: "POST", body: { email, password } });
        await start(r.token);
      },
      register: async (code, email, password) => {
        const r = await request<{ token: string }>("/api/mobile/register", { method: "POST", body: { code, email, password } });
        await start(r.token);
      },
      logout,
      refreshMe: async () => {
        if (token) await loadMe(token);
      },
      api: async <T,>(path: string, opts: { method?: "GET" | "POST"; body?: unknown } = {}) => {
        try {
          return await request<T>(path, { ...opts, token });
        } catch (e) {
          if (e instanceof ApiError && e.status === 401) await logout();
          throw e;
        }
      },
    }),
    [ready, token, me, start, logout, loadMe],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth debe usarse dentro de AuthProvider");
  return v;
}
