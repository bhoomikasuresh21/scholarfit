"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { api } from "@/lib/api";
import { currentUser, loginHref } from "@/lib/session";
import type { AuthUser } from "@/types/auth";

const studentLinks = [
  { href: "/profile", label: "Profile" },
  { href: "/scholarships", label: "Scholarships" },
  { href: "/checklists", label: "Checklists" },
  { href: "/combinations", label: "Combinations" },
  { href: "/compare", label: "Compare" },
  { href: "/readiness", label: "Readiness" },
  { href: "/applications", label: "Applications" },
  { href: "/renewals", label: "Renewals" },
  { href: "/notifications", label: "Reminders" },
  { href: "/assistant", label: "Assistant" },
];

export function SessionBar() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    void currentUser().then((account) => {
      if (active) {
        setUser(account);
        setLoaded(true);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  async function signOut() {
    setBusy(true);
    try {
      await api.post("/api/v1/auth/logout", {});
    } finally {
      window.location.href = "/";
    }
  }

  return (
    <header className="border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-5 gap-y-2 px-6 py-3">
        <Link
          href="/"
          className="text-lg font-bold tracking-tight text-slate-900"
        >
          Scholar<span className="text-emerald-700">Fit</span>
        </Link>

        <nav className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-600">
          {studentLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="transition hover:text-emerald-700"
            >
              {link.label}
            </Link>
          ))}
          {user?.role === "admin" ? (
            <>
              <Link
                href="/admin/classifications"
                className="font-medium text-amber-700 transition hover:text-amber-800"
              >
                Admin
              </Link>
              <Link
                href="/admin/documents"
                className="font-medium text-amber-700 transition hover:text-amber-800"
              >
                Doc review
              </Link>
              <Link
                href="/admin/notifications"
                className="font-medium text-amber-700 transition hover:text-amber-800"
              >
                Email log
              </Link>
            </>
          ) : null}
        </nav>

        <div className="ml-auto flex items-center gap-3 text-sm">
          {!loaded ? (
            <span className="text-slate-400">Checking session…</span>
          ) : user ? (
            <>
              <span className="hidden text-slate-500 sm:inline">
                {user.full_name}
                {user.role === "admin" ? " · admin" : ""}
              </span>
              <button
                type="button"
                onClick={signOut}
                disabled={busy}
                className="rounded-lg border border-slate-300 px-3 py-1.5 font-medium text-slate-700 transition hover:border-slate-400 disabled:opacity-60"
              >
                {busy ? "Signing out…" : "Sign out"}
              </button>
            </>
          ) : (
            <Link
              href={loginHref()}
              className="rounded-lg bg-emerald-700 px-3 py-1.5 font-medium text-white transition hover:bg-emerald-800"
            >
              Sign in
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
