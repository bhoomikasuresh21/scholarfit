import Link from "next/link";

import { siteConfig } from "@/lib/site-config";

export const metadata = {
  title: "About — ScholarFit",
  description:
    "What ScholarFit is, who runs it, and how every scholarship record is verified against an official portal.",
};

export default function AboutPage() {
  return (
    <main className="min-h-screen bg-cream px-4 py-10 sm:px-6">
      <article className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
        <Link href="/" className="text-sm text-brand-700 hover:underline">
          ← Back to home
        </Link>
        <span className="mt-6 block w-fit rounded-full bg-brand-100 px-4 py-1 text-sm font-medium text-brand-800">
          About ScholarFit
        </span>
        <h1 className="display-heading mt-3 text-3xl font-bold text-slate-900 sm:text-4xl">
          About ScholarFit
        </h1>
        <p className="mt-4 leading-relaxed text-slate-700">
          ScholarFit is an independent, student-built eligibility and
          readiness helper for scholarships and government schemes. It sits
          above official portals: it explains what a student may qualify for
          and why, which documents each scheme needs, and when to apply — then
          sends the student to the official portal to apply. It is not a
          scholarship provider, and it never makes an official decision.
        </p>

        <section className="mt-8 space-y-3 text-slate-700">
          <h2 className="text-xl font-semibold text-slate-900">
            Who runs it
          </h2>
          <p>
            ScholarFit is an independent student project. It is not run by,
            affiliated with, or endorsed by any government department or
            scholarship authority. Questions about a scheme itself should
            always go to the authority named on that scheme&apos;s official
            page.
          </p>
          <p>
            Contact:{" "}
            <a
              href={`mailto:${siteConfig.contactEmail}`}
              className="font-medium text-brand-700 hover:underline"
            >
              {siteConfig.contactEmail}
            </a>
          </p>
        </section>

        <section className="mt-8 space-y-3 text-slate-700">
          <h2 className="text-xl font-semibold text-slate-900">
            How verification works
          </h2>
          <p>
            Every scholarship record on ScholarFit needs three things before
            it can be shown:
          </p>
          <ol className="list-decimal space-y-2 pl-5">
            <li>
              An official source — a government portal page or published
              notification, linked on the scheme card as “Apply Now”.
            </li>
            <li>
              Published criteria written as rules — income ceilings, category,
              education level and similar conditions, each quoted from the
              source.
            </li>
            <li>
              A verification check by a reviewer, who confirms the record
              against the official source before it is marked verified.
            </li>
          </ol>
          <p>
            Records without a verified source are never shown as verified, and
            ScholarFit never invents a scheme, a deadline or an income limit.
            Where an official page publishes no closing date, the card says so
            plainly instead of guessing one.
          </p>
        </section>

        <section className="mt-8 space-y-3 text-slate-700">
          <h2 className="text-xl font-semibold text-slate-900">
            How eligibility is decided
          </h2>
          <p>
            Eligibility is decided only by the published rules stored as data.
            Your profile answers are compared against each rule, and every
            result shows the reason — matched, not matched, or missing
            information. No AI model decides eligibility, and no AI answer is
            presented as an official verdict.
          </p>
          <p>
            A “matched” result is guidance, not a guarantee: the official
            portal and the awarding authority make the final decision, and
            their criteria and dates always win over anything shown here.
          </p>
        </section>

        <section className="mt-8 space-y-3 text-slate-700">
          <h2 className="text-xl font-semibold text-slate-900">
            What we never ask for
          </h2>
          <p>
            ScholarFit never asks for Aadhaar numbers, bank details or
            certificate files. Profile questions are claims, not proof — a
            document claim only means you say you have it, and only a reviewer
            can mark it verified. See{" "}
            <Link href="/legal" className="font-medium text-brand-700 hover:underline">
              Privacy &amp; terms
            </Link>{" "}
            for what is stored and why.
          </p>
        </section>

        <div className="mt-10 flex flex-wrap gap-3">
          <Link
            href="/profile"
            className="rounded-lg bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-800"
          >
            Create your profile →
          </Link>
          <Link
            href="/scholarships"
            className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-brand-400 hover:text-brand-800"
          >
            Browse schemes
          </Link>
        </div>
      </article>
    </main>
  );
}
