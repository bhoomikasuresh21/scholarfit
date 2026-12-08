"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { ApiError, api } from "@/lib/api";
import { currentUser, safeNextPath } from "@/lib/session";
import { getSupabase } from "@/lib/supabase";
import {
  ProfileForm,
  buildProfileCreatePayload,
  emptyProfileForm,
  type ProfileFormValues,
} from "@/components/ProfileForm";
import type { AuthResponse } from "@/types/auth";

type Mode = "login" | "register";

/** Friendly text for the ?error= codes the API redirects back with. */
const GOOGLE_ERROR_MESSAGES: Record<string, string> = {
  google_not_configured:
    "Google sign-in is not set up on the server yet. Use your email and password, or ask the admin to configure Google sign-in.",
  google_state:
    "That Google sign-in attempt expired or did not match. Please try Continue with Google again.",
  google_failed:
    "Google sign-in did not complete. Please try again, or use your email and password.",
  google_conflict:
    "This email is already linked to a different Google account. Use the Google account you signed in with before, or your password.",
  account_disabled:
    "This account is inactive. Please contact the ScholarFit team for help.",
};

export default function LoginPage() {
  const [mode, setMode] = useState<Mode>("login");
  const [step, setStep] = useState<1 | 2>(1);
  const [nextPath, setNextPath] = useState("/scholarships");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const target = safeNextPath(query.get("next"));
    setNextPath(target);
    if (query.get("mode") === "register") {
      setMode("register");
      if (query.get("step") === "2") setStep(2);
    }
    const googleError = GOOGLE_ERROR_MESSAGES[query.get("error") ?? ""];
    if (googleError) setError(googleError);
    // Already signed in? Skip the login page entirely.
    void currentUser().then((account) => {
      if (account) window.location.href = target;
    });
  }, []);

  async function submitAccount(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (mode === "register") {
      window.location.href = "/about";
      return;
    }
    setBusy(true);
    try {
      await api.post<AuthResponse>("/api/v1/auth/login", { email, password });
      window.location.href = nextPath;
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Could not sign in. Please try again.",
      );
      setBusy(false);
    }
  }

  async function submitSignup(values: ProfileFormValues) {
    setError(null);
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    setBusy(true);
    try {
      await api.post<AuthResponse>("/api/v1/auth/register", {
        full_name: values.full_name.trim(),
        email: values.email.trim(),
        password,
        profile: buildProfileCreatePayload(values),
      });
      window.location.href = nextPath;
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Could not create your account. Please try again.",
      );
      setBusy(false);
    }
  }

  async function signInWithGoogle() {
    setError(null);
    setBusy(true);
    try {
      const callback = new URL("/auth/callback", window.location.origin);
      callback.searchParams.set("next", nextPath);
      const { error: googleError } = await getSupabase().auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: callback.toString() },
      });
      if (googleError) setError(googleError.message);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Google sign-in is unavailable.");
    } finally {
      setBusy(false);
    }
  }

  function switchMode(next: Mode) {
    setMode(next);
    setStep(1);
    setError(null);
  }

  // Step 2 of signup is the full details form, so it needs a wide card.
  const wide = mode === "register" && step === 2;

  return (
    <main className="flex min-h-screen items-center justify-center bg-cream px-6 py-12">
      <div
        className={`w-full rounded-2xl border border-slate-200 bg-white p-8 shadow-sm ${
          wide ? "max-w-5xl" : "max-w-md"
        }`}
      >
        {/* "/" redirects to /login when logged out, so this goes to the
            public About page instead of looping back here. */}
        <Link href="/about" className="text-sm font-medium text-brand-700">
          ← ScholarFit
        </Link>

        {wide ? (
          <>
            <span className="mt-4 block w-fit rounded-full bg-brand-100 px-4 py-1 text-sm font-medium text-brand-800">
              Step 2 · Your details
            </span>
            <h1 className="display-heading mt-3 text-2xl font-bold text-slate-900">
              Tell us about yourself
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Your account is almost ready, {fullName || "student"}. These
              details decide which scholarships you qualify for — give them
              now and you will not be asked again afterwards.
            </p>
            <button
              type="button"
              onClick={() => setStep(1)}
              className="mt-3 text-sm font-medium text-brand-700 hover:underline"
            >
              ← Back to account details
            </button>
            {error ? (
              <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                {error}
              </p>
            ) : null}
            <div className="mt-6">
              <label className="mb-4 block text-sm">
                <span className="font-medium text-slate-700">Password</span>
                <input
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                />
                <span className="mt-1 block text-xs text-slate-500">
                  At least 8 characters.
                </span>
              </label>
              <ProfileForm
                initial={{
                  ...emptyProfileForm,
                  full_name: fullName,
                  email,
                }}
                submitLabel="Create my account"
                busy={busy}
                onSubmit={(values) => void submitSignup(values)}
              />
            </div>
          </>
        ) : (
          <>
            <span className="mt-4 block w-fit rounded-full bg-brand-100 px-4 py-1 text-sm font-medium text-brand-800">
              {mode === "login" ? "Welcome back" : "Join ScholarFit"}
            </span>
            <h1 className="display-heading mt-3 text-2xl font-bold text-slate-900">
              {mode === "login" ? "Sign in" : "Create your account"}
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              {mode === "login"
                ? "Your profile, documents and applications stay linked to your account."
                : "One account keeps your saved profile private to you. Your details are collected right here, during signup."}
            </p>

            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              disabled={busy}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <span aria-hidden="true" className="text-lg font-bold leading-none text-brand-700">
                G
              </span>
              Continue with Google
            </button>

            <div className="mt-5 flex items-center gap-3" aria-hidden="true">
              <span className="h-px flex-1 bg-slate-200" />
              <span className="text-xs font-medium uppercase tracking-wide text-slate-400">
                or
              </span>
              <span className="h-px flex-1 bg-slate-200" />
            </div>

            <div className="mt-6 grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1 text-sm font-medium">
              <button
                type="button"
                onClick={() => switchMode("login")}
                className={`rounded-lg px-3 py-2 transition ${
                  mode === "login"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600"
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => switchMode("register")}
                className={`rounded-lg px-3 py-2 transition ${
                  mode === "register"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600"
                }`}
              >
                Create account
              </button>
            </div>

            <form onSubmit={submitAccount} className="mt-6 space-y-4">
              {mode === "register" ? (
                <label className="block text-sm">
                  <span className="font-medium text-slate-700">Full name</span>
                  <input
                    value={fullName}
                    onChange={(event) => setFullName(event.target.value)}
                    required
                    minLength={2}
                    maxLength={200}
                    autoComplete="name"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                  />
                </label>
              ) : null}

              <label className="block text-sm">
                <span className="font-medium text-slate-700">Email</span>
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                  autoComplete="email"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                />
              </label>

              <label className="block text-sm">
                <span className="font-medium text-slate-700">Password</span>
                <input
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  minLength={mode === "register" ? 8 : 1}
                  autoComplete={
                    mode === "register" ? "new-password" : "current-password"
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                />
                {mode === "register" ? (
                  <span className="mt-1 block text-xs text-slate-500">
                    At least 8 characters. ScholarFit stores only a salted hash.
                  </span>
                ) : null}
              </label>

              {error ? (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                  {error}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-lg bg-brand-700 px-4 py-2.5 font-semibold text-white transition hover:bg-brand-800 disabled:opacity-60"
              >
                {busy
                  ? "Please wait…"
                  : mode === "login"
                    ? "Sign in"
                    : "Continue →"}
              </button>
            </form>
          </>
        )}

        <p className="mt-5 text-xs leading-relaxed text-slate-500">
          ScholarFit never asks for Aadhaar, bank details or certificate
          uploads. Sensitive profile questions are optional.
        </p>
      </div>
    </main>
  );
}
