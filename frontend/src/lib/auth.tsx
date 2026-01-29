import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { apiFetch } from "./api";
import { Department, Role } from "./types";

export interface User {
  id: number;
  username: string;
  roles: Role[];
  department: Department | null;
  full_name: string | null;
}

interface AuthContextValue {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);
const STORAGE_KEY = "cost_portal_token";

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(STORAGE_KEY));
  const [loading, setLoading] = useState(true);

  const loadMe = useCallback(async (currentToken: string) => {
    const data = await apiFetch<{ user: User }>("/auth/me", {}, currentToken);
    setUser(data.user);
  }, []);

  useEffect(() => {
    const boot = async () => {
      try {
        if (token) {
          await loadMe(token);
        }
      } catch {
        setUser(null);
        setToken(null);
        localStorage.removeItem(STORAGE_KEY);
      } finally {
        setLoading(false);
      }
    };
    boot();
  }, [loadMe, token]);

  const login = useCallback(async (username: string, password: string) => {
    const data = await apiFetch<{ token: string; user: User }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password })
    });
    setToken(data.token);
    localStorage.setItem(STORAGE_KEY, data.token);
    setUser(data.user);
  }, []);

  const logout = useCallback(async () => {
    if (token) {
      await apiFetch("/auth/logout", { method: "POST" }, token);
    }
    setUser(null);
    setToken(null);
    localStorage.removeItem(STORAGE_KEY);
  }, [token]);

  const value = useMemo(
    () => ({ user, token, loading, login, logout }),
    [user, token, loading, login, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
