"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import {
  getRedirectResult,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User as FirebaseUser,
} from "firebase/auth";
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

function mapFirebaseUser(firebaseUser: FirebaseUser): User {
  return {
    email: firebaseUser.email ?? "google.user@allo.reserve",
    name: firebaseUser.displayName ?? "Google User",
  };
}

function saveUser(nextUser: User) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextUser));
}

function firebaseErrorMessage(error: unknown) {
  const message = error instanceof Error ? error.message : "Google sign-in failed.";

  if (message.includes("auth/api-key-not-valid")) {
    return "Firebase rejected the API key. Re-copy the Web app apiKey from Project settings > General > Your apps.";
  }

  if (message.includes("auth/operation-not-allowed")) {
    return "Google sign-in is not enabled in Firebase Authentication.";
  }

  if (message.includes("auth/unauthorized-domain")) {
    return "This domain is not authorized in Firebase Authentication settings.";
  }

  return message;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function bootstrapAuth() {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored) {
        setUser(JSON.parse(stored) as User);
        setReady(true);
        return;
      }

      if (hasFirebaseConfig()) {
        try {
          const result = await getRedirectResult(firebaseAuth());
          if (result?.user && !cancelled) {
            const nextUser = mapFirebaseUser(result.user);
            saveUser(nextUser);
            setUser(nextUser);
          }
        } catch {
          // Login page will let the user retry if Firebase redirect handling fails.
        }
      }

      if (!cancelled) {
        setReady(true);
      }
    }

    void bootstrapAuth();

    return () => {
      cancelled = true;
    };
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
          const nextUser = mapFirebaseUser(result.user);
          saveUser(nextUser);
          setUser(nextUser);
          router.replace("/");
          return { ok: true };
        } catch (error) {
          if (error instanceof Error && error.message.includes("auth/popup-blocked")) {
            const provider = new GoogleAuthProvider();
            provider.addScope("profile");
            provider.addScope("email");
            try {
              await signInWithRedirect(firebaseAuth(), provider);
              return { ok: true };
            } catch (redirectError) {
              return {
                ok: false,
                message: firebaseErrorMessage(redirectError),
              };
            }
          }

          return {
            ok: false,
            message: firebaseErrorMessage(error),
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
