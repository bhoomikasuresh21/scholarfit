import Link from "next/link";

import { GraduationCapIcon, ShieldCheckIcon } from "@/components/icons";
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

function FooterColumn({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <nav aria-label={label}>
      <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-white">
        {label}
        <span
          aria-hidden="true"
          className="mt-2.5 block h-0.5 w-6 rounded-full bg-brand-400"
        />
      </h2>
      <ul className="mt-4 space-y-2.5 text-sm">{children}</ul>
    </nav>
  );
}

function FooterLink({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <li>
      <Link
        href={href}
        className="text-brand-100/75 transition hover:text-white"
      >
        {children}
      </Link>
    </li>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-16 bg-brand-950 text-brand-100">
      <div
        aria-hidden="true"
        className="h-1 bg-gradient-to-r from-brand-800 via-brand-400 to-brand-800"
      />
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="grid gap-12 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2 lg:col-span-1">
            <Link href="/" className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600 text-white shadow-lg ring-1 ring-white/20">
                <GraduationCapIcon className="h-6 w-6" />
              </span>
              <span className="display-heading text-2xl font-bold tracking-tight text-white">
                Scholar<span className="text-brand-300">Fit</span>
              </span>
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-brand-100/70">
              Find what you qualify for. Understand why. Get ready to apply —
              using published rules and official sources only.
            </p>
            <p className="mt-4 flex items-center gap-2 text-xs font-medium text-brand-300">
              <ShieldCheckIcon className="h-4 w-4" />
              Official sources only
            </p>
          </div>

          <FooterColumn label="Explore">
            {exploreLinks.map((link) => (
              <FooterLink key={link.href} href={link.href}>
                {link.label}
              </FooterLink>
            ))}
          </FooterColumn>

          <FooterColumn label="Tools">
            {toolLinks.map((link) => (
              <FooterLink key={link.href} href={link.href}>
                {link.label}
              </FooterLink>
            ))}
          </FooterColumn>

          <FooterColumn label="About">
            {aboutLinks.map((link) => (
              <FooterLink key={link.href} href={link.href}>
                {link.label}
              </FooterLink>
            ))}
            <li>
              <a
                href={`mailto:${siteConfig.contactEmail}`}
                className="text-brand-100/75 transition hover:text-white"
              >
                Contact
              </a>
            </li>
          </FooterColumn>
        </div>

        <div className="mt-12 border-t border-white/10 pt-6">
          <div className="flex flex-col gap-3 text-sm sm:flex-row sm:items-center sm:justify-between">
            <p className="text-brand-100/60">
              © {new Date().getFullYear()} ScholarFit. All rights reserved.
            </p>
            <nav
              aria-label="Legal"
              className="flex items-center gap-6 text-brand-100/75"
            >
              <Link href="/about" className="transition hover:text-white">
                About
              </Link>
              <Link href="/legal" className="transition hover:text-white">
                Privacy &amp; terms
              </Link>
            </nav>
          </div>
          <p className="mt-4 max-w-3xl text-xs leading-relaxed text-brand-100/45">
            {siteConfig.legalNotice} ScholarFit is an eligibility and
            readiness helper, not a scholarship provider, and never replaces an
            official portal or decision.
          </p>
        </div>
      </div>
    </footer>
  );
}
