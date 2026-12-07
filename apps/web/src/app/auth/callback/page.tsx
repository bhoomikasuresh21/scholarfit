"use client";

import { useEffect, useState } from "react";

import { getSupabase } from "@/lib/supabase";
import { safeNextPath } from "@/lib/session";

export default function AuthCallbackPage() {
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function finishSignIn() {
      const searchParams = new URLSearchParams(window.location.search);
      const nextPath = safeNextPath(searchParams.get("next"));
      const code = searchParams.get("code");
      if (!code) {
        setError("Google sign-in did not return an authorization code.");
        return;
      }

      const supabase = getSupabase();
      const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
      if (exchangeError) {
        if (!cancelled) setError(exchangeError.message);
        return;
      }

      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();
      if (sessionError || !session?.access_token) {
        if (!cancelled) setError(sessionError?.message ?? "Could not create a session.");
        return;
      }

      const response = await fetch("/api/v1/auth/supabase", {
        method: "POST",
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        if (!cancelled) {
          setError(
            typeof body?.detail === "string"
              ? body.detail
              : "Could not connect your Google account to ScholarFit.",
          );
        }
        return;
      }

      window.location.replace(nextPath);
    }

    void finishSignIn();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main className="flex min-h-screen items-center justify-center bg-cream px-6 py-12">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        {error ? (
          <>
            <h1 className="text-xl font-bold text-slate-900">Sign-in failed</h1>
            <p className="mt-3 text-sm text-red-700">{error}</p>
            <a className="mt-6 inline-block font-semibold text-brand-700" href="/login">
              Back to sign in
            </a>
          </>
        ) : (
          <p className="text-slate-700">Completing Google sign-in…</p>
        )}
      </div>
    </main>
  );
}
