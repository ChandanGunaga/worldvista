"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import type { SessionUser } from "@/lib/types";
import { Alert, Field } from "@/components/ui";

export default function Login() {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [code, setCode] = useState("");
  const [mfa, setMfa] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const go = (user: SessionUser) => {
    const next = params.get("next");
    const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : null;
    router.replace(safeNext ?? (user.role === "MEMBER" ? "/dashboard" : "/admin"));
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (!mfa) {
        const r = await api<{ user?: SessionUser; mfaRequired?: boolean }>("/auth/login", { method: "POST", json: { email, password } });
        if (r.mfaRequired) setMfa(true);
        else if (r.user) go(r.user);
      } else {
        const r = await api<{ user: SessionUser }>("/auth/login/mfa", { method: "POST", json: { email, code } });
        go(r.user);
      }
    } catch (err) {
      if (err instanceof ApiError && err.data?.needsVerification) {
        router.push(`/verify-email?email=${encodeURIComponent(email)}`);
        return;
      }
      if (err instanceof ApiError && err.status === 401 && !mfa) setError("Incorrect email or password. Please check your credentials and try again.");
      else setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <div>
        <h1 className="font-serif text-3xl text-white">{mfa ? "Two-step verification" : "Member login"}</h1>
        <p className="mt-1 text-sm text-slate-500">{mfa ? `Enter the 6-digit code sent to ${email}.` : "Welcome back to World Vista."}</p>
      </div>
      {!mfa ? (
        <>
          <Field label="Email"><input className="input" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          <Field label="Password"><div className="relative"><input className="input pr-12" type={showPassword ? "text" : "password"} required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /><button type="button" className="absolute inset-y-0 right-3 flex items-center text-white/45 hover:text-white" aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} onClick={() => setShowPassword((visible) => !visible)}><svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">{showPassword ? <><path d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8"/><path d="M9.9 5.2A11.8 11.8 0 0112 5c5 0 8.5 4.2 9.5 6-.4.8-1.4 2.1-3 3.3M6.2 6.2C3.8 7.5 2.2 10 2.5 11c1 1.8 4.5 6 9.5 6 1 0 2-.2 2.8-.5"/></> : <><path d="M2.5 12S6 5 12 5s9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7z"/><circle cx="12" cy="12" r="3"/></>}</svg></button></div></Field>
          <div className="text-right text-sm"><Link href="/forgot-password" className="text-navy-700 underline">Forgot password?</Link></div>
        </>
      ) : (
        <Field label="Verification code"><input className="input text-center text-lg tracking-[0.5em]" inputMode="numeric" maxLength={6} required autoFocus value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} /></Field>
      )}
      <Alert>{error}</Alert>
      <button className="btn-lux w-full" disabled={busy}>{busy ? "Please wait…" : mfa ? "Verify & sign in" : "Sign in"}</button>
      {!mfa && <p className="text-center text-sm text-slate-600">New to World Vista? <Link href="/register" className="font-semibold text-navy-700 underline">Create an account</Link></p>}
    </form>
  );
}
