import Link from "next/link";

import {
  ArrowRightIcon,
  CalendarIcon,
  CheckIcon,
  DocumentIcon,
  ShieldCheckIcon,
} from "@/components/icons";

const trustPoints = [
  {
    icon: ShieldCheckIcon,
    title: "Checked against published rules",
    text: "Every result follows the published rules — no guessing.",
  },
  {
    icon: DocumentIcon,
    title: "Official government portals",
    text: "Each scheme links to the government portal it came from.",
  },
  {
    icon: CheckIcon,
    title: "No Aadhaar or banking data",
    text: "We never ask for Aadhaar numbers, bank details or certificate files.",
  },
];

const toolCards = [
  {
    href: "/assistant",
    title: "AI assistant",
    text: "Ask about a scheme's rules. Answers link to the official source.",
  },
  {
    href: "/combinations",
    title: "Can schemes be combined?",
    text: "Check if two schemes can be taken together, using published rules.",
  },
  {
    href: "/compare",
    title: "Compare schemes",
    text: "See deadlines and rules for schemes side by side.",
  },
  {
    href: "/readiness",
    title: "Documents & readiness",
    text: "See which documents you have and which are still missing.",
  },
  {
    href: "/applications",
    title: "Application tracker",
    text: "Track each application, from interested to applied.",
  },
  {
    href: "/renewals",
    title: "Renewal assistant",
    text: "Check the rules again for schemes you already get.",
  },
];

export default async function Home() {
  // 31 Jan 2027 is the verified SSP deadline for the SC Post Matric scheme
  // (see data/scholarships/karnataka-india-2026-01.json); days left is
  // computed from today so the sample card never goes stale.
  const daysLeft = Math.max(
    0,
    Math.ceil(
      (new Date("2027-01-31T00:00:00Z").getTime() - Date.now()) /
        (1000 * 60 * 60 * 24),
    ),
  );

  return (
    <main className="min-h-screen bg-cream">
      {/* Hero */}
      <section className="border-b border-sand bg-cream">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-2 lg:py-16">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-brand-100 px-4 py-1 text-sm font-medium text-brand-800">
              <ShieldCheckIcon className="h-4 w-4" />
              Verified State &amp; Central Portals · FY 2026–27
            </span>
            <h1 className="display-heading mt-5 text-4xl font-bold leading-tight text-slate-900 sm:text-5xl">
              Find the scholarships you actually qualify for.
            </h1>
            <p className="mt-4 max-w-xl text-lg leading-relaxed text-slate-600">
              ScholarFit checks published government rules against your
              profile, explains every result, and points you to the official
              portal to apply. No guesswork, no Aadhaar, no bank details.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href="/profile"
                className="inline-flex items-center gap-2 rounded-xl bg-brand-700 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-800"
              >
                Create your profile
                <ArrowRightIcon className="h-4 w-4" />
              </Link>
              <Link
                href="/scholarships"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:border-brand-400 hover:text-brand-800"
              >
                Browse all schemes
              </Link>
            </div>
            <dl className="mt-8 grid max-w-xl gap-4 sm:grid-cols-3">
              {trustPoints.map((point) => (
                <div key={point.title} className="flex gap-2.5">
                  <point.icon className="mt-0.5 h-5 w-5 shrink-0 text-brand-700" />
                  <div>
                    <dt className="text-sm font-semibold text-slate-900">
                      {point.title}
                    </dt>
                    <dd className="mt-0.5 text-xs leading-relaxed text-slate-600">
                      {point.text}
                    </dd>
                  </div>
                </div>
              ))}
            </dl>
          </div>

          {/* Dashboard preview — a real eligibility result, rendered as a card. */}
          <div className="relative mx-auto w-full max-w-md lg:max-w-none">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-lg sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">
                    Your matches · sample
                  </p>
                  <h2 className="mt-1 text-lg font-semibold leading-snug text-slate-900">
                    SC Post Matric Scholarship (GoI) — Karnataka
                  </h2>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-brand-200 bg-brand-100 px-3 py-1 text-xs font-medium text-brand-800">
                  <CheckIcon className="h-3.5 w-3.5" />
                  Eligible
                </span>
              </div>
              <ul className="mt-4 space-y-2 text-sm text-slate-700">
                <li className="flex items-start gap-2">
                  <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" />
                  Category SC — matches the published criterion.
                </li>
                <li className="flex items-start gap-2">
                  <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" />
                  Family income ₹2,00,000 — below the ₹2.5 lakh ceiling.
                </li>
                <li className="flex items-start gap-2">
                  <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" />
                  Studying in Karnataka — matches the state rule.
                </li>
              </ul>
              <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-4">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-700 px-3.5 py-2 text-sm font-semibold text-white">
                  Apply Now
                  <ArrowRightIcon className="h-4 w-4" />
                </span>
                <span className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-700">
                  <DocumentIcon className="h-4 w-4" />
                  Documents needed
                </span>
              </div>
            </div>
            <div className="absolute -bottom-4 -right-2 flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900 shadow-md sm:-right-4">
              <CalendarIcon className="h-4 w-4" />
              Closes 31 Jan 2027 · {daysLeft} days left
            </div>
          </div>
        </div>
      </section>

      {/* Everything in one place */}
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">
          Everything in one place
        </p>
        <h2 className="display-heading mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">
          More than a list of schemes
        </h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {toolCards.map((card) => (
            <Link
              key={card.href}
              href={card.href}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md"
            >
              <h3 className="font-semibold text-slate-900">{card.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">
                {card.text}
              </p>
            </Link>
          ))}
        </div>
        <p className="mx-auto mt-10 max-w-2xl text-center text-sm text-slate-500">
          ScholarFit checks published rules. It is not a government portal
          and cannot guarantee any benefit.
        </p>
      </section>
    </main>
  );
}
