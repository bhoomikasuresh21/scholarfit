"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import {
  ChevronDownIcon,
  CloseIcon,
  GraduationCapIcon,
  MenuIcon,
} from "@/components/icons";
import { api } from "@/lib/api";
import { currentUser, loginHref } from "@/lib/session";
import type { AuthUser } from "@/types/auth";

const primaryLinks = [
  { href: "/profile", label: "Profile" },
  { href: "/scholarships", label: "Scholarships" },
  { href: "/compare", label: "Compare" },
  { href: "/assistant", label: "Assistant" },
];

const moreLinks = [
  { href: "/checklists", label: "Checklists" },
  { href: "/combinations", label: "Combinations" },
  { href: "/readiness", label: "Readiness" },
  { href: "/applications", label: "Applications" },
  { href: "/renewals", label: "Renewals" },
  { href: "/notifications", label: "Reminders" },
];

export function SessionBar() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);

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

  // Close the "More" menu on Escape or on a click outside it.
  useEffect(() => {
    if (!moreOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setMoreOpen(false);
    }
    function onPointerDown(event: MouseEvent) {
      if (
        moreRef.current &&
        !moreRef.current.contains(event.target as Node)
      ) {
        setMoreOpen(false);
      }
    }
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onPointerDown);
    };
  }, [moreOpen]);

  async function signOut() {
    setBusy(true);
    try {
      await api.post("/api/v1/auth/logout", {});
    } finally {
      window.location.href = "/";
    }
  }

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-cream/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-x-4 px-4 py-3 sm:px-6">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2 text-lg font-bold tracking-tight text-slate-900"
          aria-label="ScholarFit home"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-700 text-white">
            <GraduationCapIcon className="h-5 w-5" />
          </span>
          Scholar<span className="text-brand-700">Fit</span>
        </Link>

        {/* Desktop nav */}
        <nav
          className="hidden items-center gap-x-4 text-sm text-slate-600 md:flex"
          aria-label="Main navigation"
        >
          {primaryLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded px-1 py-1 transition hover:text-brand-700"
            >
              {link.label}
            </Link>
          ))}

          <div className="relative" ref={moreRef}>
            <button
              type="button"
              onClick={() => setMoreOpen((open) => !open)}
              aria-expanded={moreOpen}
              aria-haspopup="true"
              className="flex items-center gap-1 rounded px-1 py-1 transition hover:text-brand-700"
            >
              More
              <ChevronDownIcon
                className={`h-3.5 w-3.5 transition-transform ${moreOpen ? "rotate-180" : ""}`}
              />
            </button>
            {moreOpen ? (
              <div className="absolute right-0 top-full mt-2 w-56 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
                {moreLinks.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setMoreOpen(false)}
                    className="block px-4 py-2 text-sm text-slate-700 transition hover:bg-cream hover:text-brand-700"
                  >
                    {link.label}
                  </Link>
                ))}
              </div>
            ) : null}
          </div>

          {user?.role === "admin" ? (
            <>
              <Link
                href="/admin/classifications"
                className="rounded px-1 py-1 font-medium text-amber-700 transition hover:text-amber-800"
              >
                Admin
              </Link>
              <Link
                href="/admin/documents"
                className="rounded px-1 py-1 font-medium text-amber-700 transition hover:text-amber-800"
              >
                Doc review
              </Link>
              <Link
                href="/admin/notifications"
                className="rounded px-1 py-1 font-medium text-amber-700 transition hover:text-amber-800"
              >
                Email log
              </Link>
            </>
          ) : null}
        </nav>

        <div className="ml-auto flex items-center gap-3 text-sm">
          {!loaded ? (
            // Reserved-width skeleton: no text flash while the session loads.
            <span
              aria-hidden="true"
              className="inline-block h-8 w-20 animate-pulse rounded-lg bg-slate-200"
            />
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
              className="rounded-lg bg-brand-700 px-3 py-1.5 font-medium text-white transition hover:bg-brand-800"
            >
              Sign in
            </Link>
          )}

          {/* Mobile menu button */}
          <button
            type="button"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 text-slate-700 transition hover:bg-white md:hidden"
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            onClick={() => setMobileOpen((open) => !open)}
          >
            {mobileOpen ? (
              <CloseIcon className="h-5 w-5" />
            ) : (
              <MenuIcon className="h-5 w-5" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile nav panel */}
      {mobileOpen ? (
        <nav
          className="border-t border-slate-200 bg-cream px-4 py-3 md:hidden"
          aria-label="Mobile navigation"
        >
          <div className="flex flex-col gap-1 text-sm">
            {[...primaryLinks, ...moreLinks].map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-slate-700 transition hover:bg-white hover:text-brand-700"
              >
                {link.label}
              </Link>
            ))}
            {user?.role === "admin" ? (
              <>
                <Link
                  href="/admin/classifications"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg px-3 py-2 font-medium text-amber-700 transition hover:bg-white"
                >
                  Admin
                </Link>
                <Link
                  href="/admin/documents"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg px-3 py-2 font-medium text-amber-700 transition hover:bg-white"
                >
                  Doc review
                </Link>
                <Link
                  href="/admin/notifications"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg px-3 py-2 font-medium text-amber-700 transition hover:bg-white"
                >
                  Email log
                </Link>
              </>
            ) : null}
          </div>
        </nav>
      ) : null}
    </header>
  );
}
