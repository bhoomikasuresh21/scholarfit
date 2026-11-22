import Link from "next/link";

import { siteConfig } from "@/lib/site-config";

export const metadata = {
  title: "Privacy & terms — ScholarFit",
};

export default function LegalPage() {
  return (
    <main className="min-h-screen bg-slate-50 px-4 py-10 sm:px-6">
      <article className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
        <Link href="/" className="text-sm text-emerald-700 hover:underline">
          ← Back to home
        </Link>
        <h1 className="mt-6 text-3xl font-bold text-slate-900">
          Privacy, terms and contact
        </h1>

        <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-semibold">Placeholder notice for a college project.</p>
          <p className="mt-1">
            Replace the institution name, contact address and this notice through
            environment variables and a reviewed policy before a public launch.
          </p>
        </div>

        <section className="mt-8 space-y-3 text-slate-700">
          <h2 className="text-xl font-semibold text-slate-900">What this app does</h2>
          <p>
            ScholarFit helps a student understand what they may qualify for, why a
            published criterion matched or did not match, which documents they
            claim to have, and which deadlines are approaching. It is an
            intelligence and readiness layer above official portals. It is not a
            scholarship provider and does not make official decisions.
          </p>
          <p>{siteConfig.legalNotice}</p>
        </section>

        <section className="mt-8 space-y-3 text-slate-700">
          <h2 className="text-xl font-semibold text-slate-900">What we store</h2>
          <p>
            A student account (name and email), a self-declared profile, claims
            about documents, application tracking notes, and an audit trail of
            administrative actions. Eligibility is decided only by published
            rules stored as data — never by an AI model.
          </p>
          <p>
            We do not ask for Aadhaar numbers, bank details or certificate files.
            Sensitive family questions are optional. A document claim is not
            proof; only a reviewer can mark it verified.
          </p>
        </section>

        <section className="mt-8 space-y-3 text-slate-700">
          <h2 className="text-xl font-semibold text-slate-900">Your responsibility</h2>
          <p>
            Confirm every criterion, deadline and document requirement on the
            official scholarship portal before applying. ScholarFit assessments,
            match scores and readiness scores are informal guidance and are not
            official results.
          </p>
        </section>

        <section className="mt-8 space-y-3 text-slate-700">
          <h2 className="text-xl font-semibold text-slate-900">Contact</h2>
          <p>
            {siteConfig.name} is operated for this project by{" "}
            {siteConfig.institution}.
          </p>
          <p>
            Email:{" "}
            <a
              href={`mailto:${siteConfig.contactEmail}`}
              className="text-emerald-700 hover:underline"
            >
              {siteConfig.contactEmail}
            </a>
          </p>
        </section>
      </article>
    </main>
  );
}
