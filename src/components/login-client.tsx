"use client";

import { FormEvent, useState } from "react";
import { LockKeyhole, LogIn, Mail } from "lucide-react";
import { demoCredentials, useAuth } from "./auth-provider";
import ThemeToggle from "./theme-toggle";

export default function LoginClient() {
  const { login, loginWithGoogle } = useAuth();
  const [email, setEmail] = useState(demoCredentials.email);
  const [password, setPassword] = useState(demoCredentials.password);
  const [error, setError] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!login(email, password)) {
      setError("Invalid email or password.");
    }
  }

  async function continueWithGoogle() {
    setError("");
    const result = await loginWithGoogle();
    if (!result.ok) {
      setError(result.message);
    }
  }

  return (
    <main className="loginShell">
      <div className="loginTop">
        <p className="eyebrow">Allo Reserve</p>
        <ThemeToggle />
      </div>
      <section className="loginPanel">
        <div className="loginVisual" aria-hidden="true">
          <div className="loginBadge">
            <LockKeyhole size={28} />
          </div>
          <h1>Inventory control starts here</h1>
          <p>Sign in to manage checkout reservations, warehouse availability, and payment confirmation flows.</p>
          <div className="credentialHint">
            <span>{demoCredentials.email}</span>
            <span>{demoCredentials.password}</span>
          </div>
        </div>

        <form className="loginForm" onSubmit={submit}>
          <h2>Sign in</h2>
          <label>
            Email
            <span className="inputWrap">
              <Mail size={18} />
              <input
                autoComplete="email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </span>
          </label>
          <label>
            Password
            <span className="inputWrap">
              <LockKeyhole size={18} />
              <input
                autoComplete="current-password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </span>
          </label>
          {error ? <p className="formError">{error}</p> : null}
          <button className="primary loginButton" type="submit">
            <LogIn size={17} />
            Login
          </button>
          <div className="loginDivider">
            <span>or</span>
          </div>
          <button className="googleButton" type="button" onClick={() => void continueWithGoogle()}>
            <span className="googleMark" aria-hidden="true">G</span>
            Continue with Google
          </button>
          <p className="loginNote">
            Google sign-in uses Firebase Auth when configured. Email/password remains available for local review.
          </p>
        </form>
      </section>
    </main>
  );
}
