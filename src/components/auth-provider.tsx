"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { GoogleAuthProvider, signInWithPopup, signOut } from "firebase/auth";
import { firebaseAuth, hasFirebaseConfig } from "@/lib/firebase";

type User = {
  email: string;
  name: string;
};

type AuthContextValue = {
  user: User | null;
  login: (email: string, password: string) => boolean;
  loginWithGoogle: () => Promise<{ ok: true } | { ok: false; message: string }>;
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
      async loginWithGoogle() {
        if (!hasFirebaseConfig()) {
          const nextUser = { email: "google.user@allo.reserve", name: "Google User" };
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextUser));
          setUser(nextUser);
          router.replace("/");
          return { ok: true };
        }

        try {
          const provider = new GoogleAuthProvider();
          provider.addScope("profile");
          provider.addScope("email");
          const result = await signInWithPopup(firebaseAuth(), provider);
          const nextUser = {
            email: result.user.email ?? "google.user@allo.reserve",
            name: result.user.displayName ?? "Google User",
          };
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextUser));
          setUser(nextUser);
          router.replace("/");
          return { ok: true };
        } catch (error) {
          return {
            ok: false,
            message: error instanceof Error ? error.message : "Google sign-in failed.",
          };
        }
      },
      logout() {
        window.localStorage.removeItem(STORAGE_KEY);
        if (hasFirebaseConfig()) {
          void signOut(firebaseAuth()).catch(() => undefined);
        }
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
