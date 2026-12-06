"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { ApiError, api } from "@/lib/api";
import { DEADLINE_STYLES, formatDeadline } from "@/types/deadline";
import {
  STATUS_LABELS,
  STATUS_STYLES,
  type EligibilityStatus,
  type MatchResponse,
  type MatchResult,
  type Scholarship,
} from "@/types/scholarship";

const MAX_SELECTED = 4;
const fieldClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100";

function showValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (Array.isArray(value)) return value.map(showValue).join(", ");
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function humanizeField(field: string): string {
  return field.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

const resultStyles: Record<string, string> = {
  matched: "bg-brand-50 text-brand-800",
  not_matched: "bg-red-50 text-red-800",
  missing_info: "bg-sky-50 text-sky-800",
  not_applicable: "bg-slate-100 text-slate-600",
};

export default function ComparePage() {
  const [scholarships, setScholarships] = useState<Scholarship[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [matches, setMatches] = useState<Record<string, MatchResult>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    api
      .get<Scholarship[]>("/api/v1/scholarships")
      .then(setScholarships)
      .catch((problem: unknown) =>
        setError(
          problem instanceof ApiError
            ? problem.message
            : "Could not load scholarships.",
        ),
      )
      .finally(() => setLoading(false));

    // Pre-select schemes linked from a scheme card (?slug=a&slug=b).
    const preselected = new URLSearchParams(window.location.search)
      .getAll("slug")
      .map((slug) => slug.trim())
      .filter(Boolean)
      .slice(0, MAX_SELECTED);
    if (preselected.length > 0) setSelected(preselected);
  }, []);

  function toggle(slug: string) {
    setSelected((current) => {
      if (current.includes(slug)) return current.filter((item) => item !== slug);
      if (current.length >= MAX_SELECTED) return current;
      return [...current, slug];
    });
  }

  async function compare() {
    if (selected.length === 0) {
      setError("Choose at least one scholarship to compare.");
      return;
    }
    setBusy(true);
    setError(null);
    setMatches({});
    try {
      // The profile is resolved from the session — no id anywhere.
      const response = await api.post<MatchResponse>("/api/v1/matches", {
        profile_id: "me",
      });
      const wanted = new Set(selected);
      const next: Record<string, MatchResult> = {};
      for (const result of response.results) {
        if (wanted.has(result.slug)) next[result.slug] = result;
      }
      setMatches(next);
    } catch (problem: unknown) {
      if (problem instanceof ApiError && problem.status === 404) {
        setError("Create your profile first, then compare scholarships.");
      } else {
        setError(
          problem instanceof ApiError
            ? problem.message
            : "Could not calculate eligibility.",
        );
      }
    } finally {
      setBusy(false);
    }
  }

  const chosen = selected
    .map((slug) => scholarships.find((item) => item.slug === slug))
    .filter((item): item is Scholarship => Boolean(item));

  const trimmedQuery = query.trim().toLowerCase();
  const suggestions =
    trimmedQuery === ""
      ? []
      : scholarships.filter((scholarship) =>
          scholarship.title.toLowerCase().includes(trimmedQuery),
        );

  return (
    <main className="min-h-screen bg-cream px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-7xl">
        <Link
          href="/scholarships"
          className="text-sm text-brand-700 hover:underline"
        >
          ← Back to scholarships
        </Link>

        <header className="mt-6">
          <span className="rounded-full bg-brand-100 px-4 py-1 text-sm font-medium text-brand-800">
            Side by side
          </span>
          <h1 className="display-heading mt-3 text-3xl font-bold text-slate-900 sm:text-4xl">
            Compare scholarships
          </h1>
          <p className="mt-2 max-w-3xl text-slate-600">
            Pick up to four scholarships. We show their rules, deadlines and
            your result side by side. Always check the official portal before
            you decide.
          </p>
        </header>

      {error ? (
        <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error}
        </div>
      ) : null}

      <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <p className="text-sm text-slate-600">
            We check eligibility using your saved profile.
          </p>
          <button
            type="button"
            onClick={compare}
            disabled={busy || selected.length === 0}
            className="rounded-lg bg-brand-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? "Comparing…" : "Compare selected"}
          </button>
        </div>

        <div className="mt-6">
          <label
            htmlFor="scholarship-search"
            className="text-sm font-medium text-slate-700"
          >
            Search scholarships by name
          </label>
          <div className="relative mt-2">
            <input
              id="scholarship-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Type a scholarship name…"
              autoComplete="off"
              className={fieldClass}
            />
            {trimmedQuery !== "" ? (
              <div className="absolute z-10 mt-1 max-h-64 w-full overflow-auto rounded-xl border border-slate-200 bg-white shadow-lg">
                {suggestions.length === 0 ? (
                  <p className="px-3 py-2 text-sm text-slate-500">
                    No scholarships match “{query.trim()}”.
                  </p>
                ) : (
                  suggestions.map((scholarship) => {
                    const active = selected.includes(scholarship.slug);
                    return (
                      <button
                        key={scholarship.slug}
                        type="button"
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => {
                          toggle(scholarship.slug);
                          setQuery("");
                        }}
                        className="flex w-full items-start justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-brand-50"
                      >
                        <span>
                          <span className="block font-medium text-slate-900">
                            {scholarship.title}
                          </span>
                          <span className="mt-0.5 block text-xs text-slate-500">
                            {scholarship.source_name}
                          </span>
                        </span>
                        {active ? (
                          <span className="shrink-0 font-medium text-brand-700">
                            ✓ Selected
                          </span>
                        ) : null}
                      </button>
                    );
                  })
                )}
              </div>
            ) : null}
          </div>
          {selected.length >= MAX_SELECTED ? (
            <p className="mt-2 text-xs text-slate-500">
              You can compare up to {MAX_SELECTED} scholarships. Remove one to
              add another.
            </p>
          ) : null}

          {chosen.length > 0 ? (
            <div className="mt-4">
              <p className="text-sm font-medium text-slate-700">
                Selected ({selected.length}/{MAX_SELECTED})
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {chosen.map((scholarship) => (
                  <span
                    key={scholarship.slug}
                    className="inline-flex items-center gap-2 rounded-full border border-brand-300 bg-brand-50 px-3 py-1 text-sm text-brand-900"
                  >
                    {scholarship.title}
                    <button
                      type="button"
                      onClick={() => toggle(scholarship.slug)}
                      aria-label={`Remove ${scholarship.title}`}
                      className="text-base font-bold leading-none text-brand-700 hover:text-brand-900"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>
          ) : null}

          <button
            type="button"
            onClick={() => setShowAll((current) => !current)}
            className="mt-4 text-sm font-medium text-brand-700 hover:underline"
          >
            {showAll ? "Hide all scholarships ↑" : "See All Scholarships ↓"}
          </button>

          {showAll ? (
            loading ? (
              <p className="mt-3 text-sm text-slate-500">Loading schemes…</p>
            ) : scholarships.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">
                No scholarships are available to compare yet.
              </p>
            ) : (
              <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {scholarships.map((scholarship) => {
                  const active = selected.includes(scholarship.slug);
                  return (
                    <label
                      key={scholarship.slug}
                      className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm transition ${
                        active
                          ? "border-brand-400 bg-brand-50"
                          : "border-slate-200 bg-white hover:border-slate-300"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={active}
                        onChange={() => toggle(scholarship.slug)}
                        className="mt-0.5 h-4 w-4 accent-brand-700"
                      />
                      <span>
                        <span className="block font-medium text-slate-900">
                          {scholarship.title}
                        </span>
                        <span className="mt-0.5 block text-xs text-slate-500">
                          {scholarship.source_name} · {scholarship.slug}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            )
          ) : null}
        </div>
      </section>

      {chosen.length > 0 ? (
        <section className="mt-8 overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div
            className="grid min-w-[900px] gap-4 p-5"
            style={{ gridTemplateColumns: `repeat(${chosen.length}, minmax(240px, 1fr))` }}
          >
            {chosen.map((scholarship) => {
              const match = matches[scholarship.slug];
              const status: EligibilityStatus | undefined = match?.status;
              return (
                <div
                  key={scholarship.slug}
                  className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <div className="border-b border-slate-100 pb-3">
                    <h2 className="font-semibold text-slate-900">
                      {scholarship.title}
                    </h2>
                    <a
                      href={scholarship.official_url}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 inline-block text-xs font-medium text-brand-700 underline"
                    >
                      Official source ↗
                    </a>
                  </div>

                  <div className="flex flex-wrap gap-2 text-xs">
                    <span
                      className={`rounded-full border px-2 py-1 font-medium ${
                        scholarship.verification_status === "verified"
                          ? "border-brand-200 bg-brand-100 text-brand-800"
                          : "border-amber-200 bg-amber-100 text-amber-800"
                      }`}
                    >
                      {scholarship.verification_status === "verified"
                        ? "Verified record"
                        : "Unverified record"}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-1 font-medium ${DEADLINE_STYLES[scholarship.deadline_status]}`}
                    >
                      {scholarship.application_deadline
                        ? `Closes ${formatDeadline(scholarship.application_deadline)}`
                        : scholarship.deadline_label}
                    </span>
                  </div>

                  <div className="rounded-xl bg-cream p-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Your result
                    </p>
                    {status ? (
                      <>
                        <span
                          className={`mt-1 inline-flex rounded-full border px-3 py-1 text-sm font-semibold ${STATUS_STYLES[status]}`}
                        >
                          {STATUS_LABELS[status]}
                        </span>
                        {match?.explanation ? (
                          <p className="mt-2 text-xs text-slate-600">
                            {match.explanation}
                          </p>
                        ) : null}
                      </>
                    ) : (
                      <p className="mt-1 text-sm text-slate-500">
                        Press “Compare selected” to see your result.
                      </p>
                    )}
                  </div>

                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Published criteria
                    </p>
                    <ul className="mt-2 space-y-2">
                      {scholarship.rules.map((rule, index) => (
                        <li
                          key={`${rule.field}-${index}`}
                          className="rounded-lg bg-cream p-2 text-xs text-slate-700"
                        >
                          <p className="font-medium text-slate-900">
                            {humanizeField(rule.field)} {rule.operator}{" "}
                            {showValue(rule.value)}
                          </p>
                          <p className="mt-0.5 text-slate-500">
                            {rule.required ? "Required" : "Optional"}
                            {rule.source ? ` · ${rule.source}` : ""}
                          </p>
                          {match ? (
                            <p
                              className={`mt-1 rounded px-2 py-1 font-medium ${
                                resultStyles[
                                  match.criteria[index]?.result ?? ""
                                ] ?? "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {match.criteria[index]?.reason ??
                                "No explanation available."}
                            </p>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ) : (
        <section className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          Select one or more scholarships above to see a side-by-side view.
        </section>
      )}

      <p className="mt-6 text-center text-xs text-slate-500">
        This comparison is only a guide, not an official decision. Always
        confirm dates, eligibility and documents on the official portal.
      </p>
      </div>
    </main>
  );
}
