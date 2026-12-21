"use client";

import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/api";
import { MIN_PASSWORD } from "@/lib/validation";

type Mode = "login" | "signup";

export function AuthForm({ mode }: { mode: Mode }) {
  const isSignup = mode === "signup";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ email?: boolean; password?: boolean }>({});
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    // Empty-field checks happen here for instant feedback; the server repeats them.
    const missing = { email: !email.trim(), password: !password };
    setFieldErrors(missing);
    if (missing.email && missing.password) return setError("Enter your email and password.");
    if (missing.email) return setError("Enter your email.");
    if (missing.password) return setError(isSignup ? "Enter a password." : "Enter your password.");

    setBusy(true);
    try {
      await api(`/api/auth/${mode}`, "POST", { email, password });
      window.location.href = "/lists";
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <section className="auth-card">
      <h1>{isSignup ? "Create your account" : "Log in"}</h1>
      <p className="muted">
        {isSignup ? "Sign up to start making to-do lists." : "Welcome back. Log in to see your lists."}
      </p>

      <form onSubmit={onSubmit} noValidate className="stack">
        {error ? (
          <div className="alert" role="alert">{error}</div>
        ) : null}

        <label className="field">
          <span>Email</span>
          <input
            type="email"
            name="email"
            autoComplete="email"
            inputMode="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={fieldErrors.email || undefined}
            autoFocus
          />
        </label>

        <label className="field">
          <span>Password</span>
          <input
            type="password"
            name="password"
            autoComplete={isSignup ? "new-password" : "current-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={fieldErrors.password || undefined}
            aria-describedby={isSignup ? "pw-hint" : undefined}
          />
          {isSignup ? <small id="pw-hint" className="muted">At least {MIN_PASSWORD} characters.</small> : null}
        </label>

        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy ? (isSignup ? "Creating account…" : "Logging in…") : isSignup ? "Sign up" : "Log in"}
        </button>
      </form>

      <p className="auth-switch">
        {isSignup ? (
          <>Already have an account? <Link href="/login">Log in</Link></>
        ) : (
          <>New here? <Link href="/signup">Create an account</Link></>
        )}
      </p>
    </section>
  );
}
