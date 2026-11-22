import Link from "next/link";

import { siteConfig } from "@/lib/site-config";

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-6xl px-4 py-8 text-sm text-slate-500 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p>
            <span className="font-semibold text-slate-700">{siteConfig.name}</span>
            {" · "}
            {siteConfig.institution}
          </p>
          <nav className="flex gap-4">
            <Link href="/legal" className="hover:text-emerald-700">
              Privacy &amp; terms
            </Link>
            <a
              href={`mailto:${siteConfig.contactEmail}`}
              className="hover:text-emerald-700"
            >
              Contact
            </a>
          </nav>
        </div>
        <p className="mt-3 max-w-3xl">{siteConfig.legalNotice}</p>
        <p className="mt-2">
          ScholarFit is an eligibility and readiness helper, not a scholarship
          provider, and never replaces an official portal or decision.
        </p>
      </div>
    </footer>
  );
}
