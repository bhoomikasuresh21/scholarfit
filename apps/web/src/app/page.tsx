import Link from "next/link";

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-8 bg-slate-50 px-6 py-16 text-center">
      <div>
        <span className="rounded-full bg-emerald-100 px-4 py-1 text-sm font-medium text-emerald-800">
          Private beta · accounts enabled
        </span>
        <h1 className="mt-4 text-5xl font-bold tracking-tight text-slate-900">
          ScholarFit
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-lg text-slate-600">
          Find what you qualify for. Understand why. Get ready to apply.
        </p>
      </div>

      <div className="grid w-full max-w-7xl gap-4 sm:grid-cols-2 lg:grid-cols-9">
        <Link
          href="/profile"
          className="rounded-2xl border border-slate-200 bg-white p-6 text-left shadow-sm transition hover:border-emerald-300 hover:shadow"
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
            Step 1
          </p>
          <h2 className="mt-2 font-semibold text-slate-900">Student profile</h2>
          <p className="mt-1 text-sm text-slate-600">
            Seven optional sections, from education to family circumstances.
          </p>
        </Link>

        <Link
          href="/scholarships"
          className="rounded-2xl border border-slate-200 bg-white p-6 text-left shadow-sm transition hover:border-emerald-300 hover:shadow"
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
            Step 2
          </p>
          <h2 className="mt-2 font-semibold text-slate-900">
            Scholarships & schemes
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Filter by six dimensions and see the reason behind every result.
          </p>
        </Link>

        <Link
          href="/readiness"
          className="rounded-2xl border border-slate-200 bg-white p-6 text-left shadow-sm transition hover:border-emerald-300 hover:shadow"
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
            Step 3
          </p>
          <h2 className="mt-2 font-semibold text-slate-900">
            Documents & readiness
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Build the checklist, separate claims from proof, and see what is
            missing.
          </p>
        </Link>

        <Link
          href="/applications"
          className="rounded-2xl border border-slate-200 bg-white p-6 text-left shadow-sm transition hover:border-emerald-300 hover:shadow"
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
            Step 4
          </p>
          <h2 className="mt-2 font-semibold text-slate-900">
            Application tracker
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Follow each scheme from interested to applied and decided, with
            private notes.
          </p>
        </Link>

        <Link
          href="/assistant"
          className="rounded-2xl border border-slate-200 bg-white p-6 text-left shadow-sm transition hover:border-emerald-300 hover:shadow"
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
            Step 5
          </p>
          <h2 className="mt-2 font-semibold text-slate-900">AI assistant</h2>
          <p className="mt-1 text-sm text-slate-600">
            Ask about verified rules and get official citations — never an AI
            eligibility verdict.
          </p>
        </Link>

        <Link
          href="/combinations"
          className="rounded-2xl border border-slate-200 bg-white p-6 text-left shadow-sm transition hover:border-emerald-300 hover:shadow"
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
            Step 6
          </p>
          <h2 className="mt-2 font-semibold text-slate-900">
            Can schemes be combined?
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Check pairs using only published rules — no guessing when a rule is
            missing.
          </p>
        </Link>

        <Link
          href="/compare"
          className="rounded-2xl border border-slate-200 bg-white p-6 text-left shadow-sm transition hover:border-emerald-300 hover:shadow"
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
            Compare
          </p>
          <h2 className="mt-2 font-semibold text-slate-900">
            Side-by-side schemes
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Line up deadlines, published criteria, and your explanations across
            up to four schemes.
          </p>
        </Link>

        <Link
          href="/renewals"
          className="rounded-2xl border border-slate-200 bg-white p-6 text-left shadow-sm transition hover:border-emerald-300 hover:shadow"
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
            Step 7
          </p>
          <h2 className="mt-2 font-semibold text-slate-900">Renewal assistant</h2>
          <p className="mt-1 text-sm text-slate-600">
            Re-check published criteria for schemes you already received.
          </p>
        </Link>

        <Link
          href="/admin/classifications"
          className="rounded-2xl border border-slate-200 bg-white p-6 text-left shadow-sm transition hover:border-amber-300 hover:shadow"
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">
            Admin
          </p>
          <h2 className="mt-2 font-semibold text-slate-900">
            Sources & taxonomy
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Staff sign-in required. Add categories and sourced records — never
            fabricated schemes.
          </p>
        </Link>
      </div>

      <p className="max-w-2xl text-sm text-slate-500">
        Eligibility is decided by published rules, never by an AI guess.
        ScholarFit is an independent readiness layer — it is not an official
        government portal and does not guarantee any benefit.
      </p>

      <p className="text-sm text-slate-500">
        Backend health:{" "}
        <a
          className="font-medium text-emerald-700 underline"
          href="/api/v1/health/db"
        >
          /api/v1/health/db
        </a>
      </p>
    </main>
  );
}
