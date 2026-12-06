import Link from "next/link";

import { GraduationCapIcon } from "@/components/icons";
import { siteConfig } from "@/lib/site-config";

const exploreLinks = [
  { href: "/profile", label: "Student profile" },
  { href: "/scholarships", label: "Scholarships & schemes" },
  { href: "/compare", label: "Compare schemes" },
  { href: "/assistant", label: "AI assistant" },
];

const toolLinks = [
  { href: "/checklists", label: "Document checklists" },
  { href: "/readiness", label: "Documents & readiness" },
  { href: "/applications", label: "Application tracker" },
  { href: "/renewals", label: "Renewal assistant" },
];

const aboutLinks = [
  { href: "/about", label: "About ScholarFit" },
  { href: "/legal", label: "Privacy & terms" },
  { href: "/scholarships", label: "Verified schemes" },
];

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Link
              href="/"
              className="flex items-center gap-2 text-lg font-bold tracking-tight text-slate-900"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-700 text-white">
                <GraduationCapIcon className="h-5 w-5" />
              </span>
              Scholar<span className="text-brand-700">Fit</span>
            </Link>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-slate-600">
              Find what you qualify for. Understand why. Get ready to apply —
              using published rules and official sources only.
            </p>
          </div>

          <nav aria-label="Explore">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Explore
            </h2>
            <ul className="mt-3 space-y-2 text-sm">
              {exploreLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-slate-600 transition hover:text-brand-700"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Tools">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Tools
            </h2>
            <ul className="mt-3 space-y-2 text-sm">
              {toolLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-slate-600 transition hover:text-brand-700"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="About">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              About
            </h2>
            <ul className="mt-3 space-y-2 text-sm">
              {aboutLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-slate-600 transition hover:text-brand-700"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
              <li>
                <a
                  href={`mailto:${siteConfig.contactEmail}`}
                  className="text-slate-600 transition hover:text-brand-700"
                >
                  Contact
                </a>
              </li>
            </ul>
          </nav>
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-slate-200 pt-6 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} ScholarFit. All rights reserved.</p>
          <p className="max-w-2xl">
            {siteConfig.legalNotice} ScholarFit is an eligibility and
            readiness helper, not a scholarship provider, and never replaces an
            official portal or decision.
          </p>
        </div>
      </div>
    </footer>
  );
}
