"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useMemo, useState } from "react";

type User = {
  email: string;
  name: string;
};

type AuthContextValue = {
  user: User | null;
  login: (email: string, password: string) => boolean;
  loginWithGoogle: () => void;
  logout: () => void;
};

const DEMO_EMAIL = "admin@allo.reserve";
const DEMO_PASSWORD = "allo1234";
const STORAGE_KEY = "allo-auth-user";

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored) {
      setUser(JSON.parse(stored) as User);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    if (!user && pathname !== "/login") {
      router.replace("/login");
    }
    if (user && pathname === "/login") {
      router.replace("/");
    }
  }, [pathname, ready, router, user]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      login(email, password) {
        if (email.trim().toLowerCase() !== DEMO_EMAIL || password !== DEMO_PASSWORD) {
          return false;
        }
        const nextUser = { email: DEMO_EMAIL, name: "Allo Ops" };
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextUser));
        setUser(nextUser);
        router.replace("/");
        return true;
      },
      loginWithGoogle() {
        const nextUser = { email: "google.user@allo.reserve", name: "Google User" };
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextUser));
        setUser(nextUser);
        router.replace("/");
      },
      logout() {
        window.localStorage.removeItem(STORAGE_KEY);
        setUser(null);
        router.replace("/login");
      },
    }),
    [router, user],
  );

  if (!ready) {
    return <div className="loadingPanel authLoading">Loading</div>;
  }

  if (!user && pathname !== "/login") {
    return <div className="loadingPanel authLoading">Redirecting</div>;
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider.");
  }
  return context;
}

export const demoCredentials = {
  email: DEMO_EMAIL,
  password: DEMO_PASSWORD,
};
