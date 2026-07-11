import React, { createContext, useContext, useEffect, useState } from "react";
import { api } from "../lib/api";
import type { Role, SessionUser } from "../lib/types";

type LoginResponse = { accessToken: string; refreshToken?: string; user: SessionUser };

type AuthCtx = {
  user: SessionUser | null;
  login: (email: string, password: string) => Promise<SessionUser>;
  register: (data: { fullName: string; email: string; password: string; role: Role; organizationName?: string; commune?: string; phone?: string }) => Promise<SessionUser>;
  logout: () => void;
};

const Ctx = createContext<AuthCtx>(null as unknown as AuthCtx);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(() => {
    try { return JSON.parse(localStorage.getItem("w2c_user") ?? "null"); } catch { return null; }
  });

  // Déconnexion forcée si le refresh token expire (événement émis par le client API).
  useEffect(() => {
    const onLogout = () => setUser(null);
    window.addEventListener("w2c:logout", onLogout);
    return () => window.removeEventListener("w2c:logout", onLogout);
  }, []);

  const persist = (d: LoginResponse) => {
    api.tokens.set(d.accessToken, d.refreshToken);
    localStorage.setItem("w2c_user", JSON.stringify(d.user));
    setUser(d.user);
    return d.user;
  };

  const value: AuthCtx = {
    user,
    login: async (email, password) => persist(await api.post<LoginResponse>("/auth/login", { email, password })),
    register: async (data) => persist(await api.post<LoginResponse>("/auth/register", data)),
    logout: () => { api.tokens.clear(); setUser(null); },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
