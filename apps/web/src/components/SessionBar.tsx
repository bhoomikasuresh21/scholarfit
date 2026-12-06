"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import {
  ChevronDownIcon,
  CloseIcon,
  GraduationCapIcon,
  MenuIcon,
  UserIcon,
} from "@/components/icons";
import { api } from "@/lib/api";
import { currentUser, loginHref } from "@/lib/session";
import type { AuthUser } from "@/types/auth";

const primaryLinks = [
  { href: "/", label: "Home" },
  { href: "/profile", label: "Profile" },
  { href: "/readiness", label: "Readiness" },
  { href: "/scholarships", label: "Scholarships" },
  { href: "/compare", label: "Comparison" },
  { href: "/applications", label: "Application Tracker" },
];

const moreLinks = [
  { href: "/assistant", label: "Assistant" },
  { href: "/checklists", label: "Checklists" },
  { href: "/combinations", label: "Combinations" },
  { href: "/renewals", label: "Renewals" },
  { href: "/notifications", label: "Reminders" },
];

const adminLinks = [
  { href: "/admin/classifications", label: "Admin" },
  { href: "/admin/documents", label: "Doc review" },
  { href: "/admin/notifications", label: "Email log" },
];

function isActive(pathname: string | null, href: string) {
  if (!pathname) return false;
  return pathname === href || pathname.startsWith(`${href}/`);
}

const desktopLink =
  "rounded-full px-3 py-2 font-medium text-slate-600 transition hover:bg-white hover:text-brand-800";
const desktopLinkActive = "bg-brand-100/90 text-brand-800 shadow-sm";

const mobileLink =
  "rounded-xl px-3 py-3 text-slate-700 transition hover:bg-white hover:text-brand-800";
const mobileLinkActive = "bg-white font-medium text-brand-800 shadow-sm";

const sectionLabel =
  "px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400";

export function SessionBar() {
  const pathname = usePathname();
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

  const moreActive = moreLinks.some((link) => isActive(pathname, link.href));

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-cream/90 shadow-[0_8px_24px_-16px_rgb(15_23_42/0.35)] backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-x-3 px-4 py-3 sm:px-6">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2.5"
          aria-label="ScholarFit home"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-700 text-white shadow-sm ring-1 ring-brand-800/30">
            <GraduationCapIcon className="h-5 w-5" />
          </span>
          <span className="display-heading text-xl font-bold tracking-tight text-slate-900">
            Scholar<span className="text-brand-700">Fit</span>
          </span>
        </Link>

        {/* Desktop nav */}
        <nav
          className="hidden items-center gap-x-1 text-sm md:flex"
          aria-label="Main navigation"
        >
          {primaryLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={isActive(pathname, link.href) ? "page" : undefined}
              className={`${desktopLink} ${
                isActive(pathname, link.href) ? desktopLinkActive : ""
              }`}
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
              className={`flex items-center gap-1.5 rounded-full px-3 py-2 font-medium text-slate-600 transition hover:bg-white hover:text-brand-800 ${
                moreOpen || moreActive ? desktopLinkActive : ""
              }`}
            >
              More
              <ChevronDownIcon
                className={`h-3.5 w-3.5 transition-transform duration-200 ${moreOpen ? "rotate-180" : ""}`}
              />
            </button>
            {moreOpen ? (
              <div className="absolute right-0 top-full mt-2 w-60 overflow-hidden rounded-2xl border border-slate-200/80 bg-white py-2 shadow-xl shadow-slate-900/10 ring-1 ring-slate-900/5">
                <p className="px-4 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">
                  More tools
                </p>
                {moreLinks.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setMoreOpen(false)}
                    aria-current={
                      isActive(pathname, link.href) ? "page" : undefined
                    }
                    className={`block px-4 py-2.5 text-sm transition hover:bg-brand-50 hover:text-brand-800 ${
                      isActive(pathname, link.href)
                        ? "bg-brand-50 font-medium text-brand-800"
                        : "text-slate-700"
                    }`}
                  >
                    {link.label}
                  </Link>
                ))}
              </div>
            ) : null}
          </div>

          {user?.role === "admin" ? (
            <>
              {adminLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={
                    isActive(pathname, link.href) ? "page" : undefined
                  }
                  className={`rounded-full px-3 py-2 font-medium text-amber-700 transition hover:bg-amber-50 hover:text-amber-800 ${
                    isActive(pathname, link.href) ? "bg-amber-50" : ""
                  }`}
                >
                  {link.label}
                </Link>
              ))}
            </>
          ) : null}
        </nav>

        <div className="ml-auto flex items-center gap-3 text-sm">
          {!loaded ? (
            // Reserved-width skeleton: no text flash while the session loads.
            <span
              aria-hidden="true"
              className="inline-block h-8 w-20 animate-pulse rounded-full bg-slate-200"
            />
          ) : user ? (
            <>
              <span className="hidden items-center gap-2 text-slate-600 sm:flex">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-100 text-brand-800 ring-1 ring-brand-200">
                  <UserIcon className="h-4 w-4" />
                </span>
                <span className="font-medium">
                  {user.full_name}
                  {user.role === "admin" ? " · admin" : ""}
                </span>
              </span>
              <button
                type="button"
                onClick={signOut}
                disabled={busy}
                className="rounded-full border border-slate-300 bg-white px-3.5 py-2 font-medium text-slate-700 shadow-sm transition hover:border-brand-300 hover:text-brand-800 disabled:opacity-60"
              >
                {busy ? "Signing out…" : "Sign out"}
              </button>
            </>
          ) : (
            <Link
              href={loginHref()}
              className="rounded-full bg-brand-700 px-4 py-2 font-medium text-white shadow-sm transition hover:bg-brand-800"
            >
              Sign in
            </Link>
          )}

          {/* Mobile menu button */}
          <button
            type="button"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-700 shadow-sm transition hover:text-brand-800 md:hidden"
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
          className="border-t border-slate-200/80 bg-cream px-4 pb-6 pt-4 shadow-[0_20px_32px_-20px_rgb(15_23_42/0.4)] md:hidden"
          aria-label="Mobile navigation"
        >
          {user ? (
            <div className="mb-5 flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-100 text-brand-800 ring-1 ring-brand-200">
                <UserIcon className="h-4.5 w-4.5" />
              </span>
              <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-800">
                {user.full_name}
                {user.role === "admin" ? (
                  <span className="text-slate-500"> · admin</span>
                ) : null}
              </span>
            </div>
          ) : null}

          <p className={sectionLabel}>Browse</p>
          <div className="flex flex-col gap-1 text-sm">
            {primaryLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                aria-current={isActive(pathname, link.href) ? "page" : undefined}
                className={`${mobileLink} ${
                  isActive(pathname, link.href) ? mobileLinkActive : ""
                }`}
              >
                {link.label}
              </Link>
            ))}
          </div>

          <p className={`${sectionLabel} pt-5`}>Tools</p>
          <div className="flex flex-col gap-1 text-sm">
            {moreLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                aria-current={isActive(pathname, link.href) ? "page" : undefined}
                className={`${mobileLink} ${
                  isActive(pathname, link.href) ? mobileLinkActive : ""
                }`}
              >
                {link.label}
              </Link>
            ))}
          </div>

          {user?.role === "admin" ? (
            <>
              <p className={`${sectionLabel} pt-5`}>Admin</p>
              <div className="flex flex-col gap-1 text-sm">
                {adminLinks.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setMobileOpen(false)}
                    aria-current={
                      isActive(pathname, link.href) ? "page" : undefined
                    }
                    className={`rounded-xl px-3 py-3 font-medium text-amber-700 transition hover:bg-white ${
                      isActive(pathname, link.href)
                        ? "bg-white shadow-sm"
                        : ""
                    }`}
                  >
                    {link.label}
                  </Link>
                ))}
              </div>
            </>
          ) : null}
        </nav>
      ) : null}
    </header>
  );
}
