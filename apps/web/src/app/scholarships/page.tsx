"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { ApiError, api } from "@/lib/api";
import { rememberedProfileId, rememberProfileId } from "@/lib/profile-storage";
import type { Application } from "@/types/application";
import { DEADLINE_STYLES, formatDeadline } from "@/types/deadline";
import {
  DIMENSIONS,
  STATUS_LABELS,
  STATUS_STYLES,
  type ClassificationCategory,
  type Dimension,
  type MatchResponse,
  type MatchResult,
  type Scholarship,
} from "@/types/scholarship";

const emptySelected: Record<Dimension, string[]> = {
  education_level: [],
  scholarship_type: [],
  student_group: [],
  geographic_coverage: [],
  provider: [],
  course_field: [],
};

const fieldClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100";

export default function ScholarshipsPage() {
  const [categories, setCategories] = useState<ClassificationCategory[]>([]);
  const [selected, setSelected] =
    useState<Record<Dimension, string[]>>(emptySelected);
  const [query, setQuery] = useState("");
  const [scholarships, setScholarships] = useState<Scholarship[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [profileId, setProfileId] = useState("");
  const [matches, setMatches] = useState<Record<string, MatchResult>>({});
  const [matching, setMatching] = useState(false);
  const [matchError, setMatchError] = useState<string | null>(null);
  const [tracked, setTracked] = useState<Record<string, string>>({});
  const [trackingId, setTrackingId] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<ClassificationCategory[]>("/api/v1/classifications")
      .then(setCategories)
      .catch((problem: unknown) =>
        setError(
          problem instanceof ApiError ? problem.message : "Could not load filters.",
        ),
      );

    const fromLink = new URLSearchParams(window.location.search)
      .get("profile")
      ?.trim();
    const saved = fromLink || rememberedProfileId();
    if (saved) setProfileId(saved);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      const params = new URLSearchParams();
      for (const dimension of DIMENSIONS) {
        for (const code of selected[dimension.key]) {
          params.append(dimension.key, code);
        }
      }
      if (query.trim()) params.set("q", query.trim());
      setLoading(true);
      api
        .get<Scholarship[]>(`/api/v1/scholarships?${params.toString()}`)
        .then((data) => {
          setScholarships(data);
          setError(null);
        })
        .catch((problem: unknown) =>
          setError(
            problem instanceof ApiError
              ? problem.message
              : "Could not load scholarships.",
          ),
        )
        .finally(() => setLoading(false));
    }, 250);
    return () => clearTimeout(timer);
  }, [selected, query]);

  function toggle(dimension: Dimension, code: string) {
    setSelected((current) => {
      const values = current[dimension];
      return {
        ...current,
        [dimension]: values.includes(code)
          ? values.filter((value) => value !== code)
          : [...values, code],
      };
    });
  }

  function clearFilters() {
    setSelected(emptySelected);
    setQuery("");
  }

  async function checkMatches() {
    if (!profileId.trim()) {
      setMatchError("Paste a saved profile ID first.");
      return;
    }
    setMatching(true);
    setMatchError(null);
    try {
      const filters: Record<string, string[]> = {};
      for (const dimension of DIMENSIONS) {
        if (selected[dimension.key].length > 0) {
          filters[dimension.key] = selected[dimension.key];
        }
      }
      const data = await api.post<MatchResponse>("/api/v1/matches", {
        profile_id: profileId.trim(),
        filters,
      });
      setMatches(
        Object.fromEntries(
          data.results.map((result) => [result.scholarship_id, result]),
        ),
      );
      rememberProfileId(profileId.trim());
    } catch (problem) {
      setMatchError(
        problem instanceof ApiError ? problem.message : "Could not check matches.",
      );
    } finally {
      setMatching(false);
    }
  }

  async function trackScholarship(scholarship: Scholarship) {
    const id = profileId.trim();
    if (!id) {
      setMatchError("Paste your profile ID first, then save a scholarship.");
      return;
    }
    setTrackingId(scholarship.id);
    setMatchError(null);
    try {
      await api.post<Application>(`/api/v1/profiles/${id}/applications`, {
        scholarship_id: scholarship.id,
      });
      setTracked((current) => ({ ...current, [scholarship.id]: "Saved" }));
      rememberProfileId(id);
    } catch (problem) {
      if (problem instanceof ApiError && problem.status === 409) {
        setTracked((current) => ({
          ...current,
          [scholarship.id]: "Already tracked",
        }));
      } else {
        setMatchError(
          problem instanceof ApiError
            ? problem.message
            : "Could not save this scholarship to your tracker.",
        );
      }
    } finally {
      setTrackingId(null);
    }
  }

  const activeFilterCount = DIMENSIONS.reduce(
    (total, dimension) => total + selected[dimension.key].length,
    0,
  );

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-6xl">
        <Link href="/" className="text-sm text-emerald-700 hover:underline">
          ← Back to home
        </Link>

        <header className="mt-6">
          <span className="rounded-full bg-emerald-100 px-4 py-1 text-sm font-medium text-emerald-800">
            Step 2 of the flow
          </span>
          <h1 className="mt-3 text-3xl font-bold text-slate-900">
            Find scholarships and schemes
          </h1>
          <p className="mt-2 max-w-3xl text-slate-600">
            Filter by published categories, then see every requirement checked
            against your profile. Status is decided by rules, never by an AI
            guess — and every result links to its official source.
          </p>
        </header>

        <div className="mt-8 grid gap-6 lg:grid-cols-[290px_1fr]">
          <aside className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold text-slate-900">Filters</h2>
                {activeFilterCount > 0 ? (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="text-xs font-medium text-emerald-700 hover:underline"
                  >
                    Clear ({activeFilterCount})
                  </button>
                ) : null}
              </div>
              <input
                className={`${fieldClass} mt-4`}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search title or description"
                aria-label="Search scholarships"
              />

              {DIMENSIONS.map((dimension) => {
                const options = categories.filter(
                  (category) => category.dimension === dimension.key,
                );
                if (options.length === 0) return null;
                return (
                  <fieldset key={dimension.key} className="mt-5">
                    <legend className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      {dimension.label}
                    </legend>
                    <div className="mt-2 max-h-44 space-y-1 overflow-y-auto pr-1">
                      {options.map((category) => (
                        <label
                          key={category.id}
                          className="flex cursor-pointer items-start gap-2 rounded px-1 py-1 text-sm text-slate-700 hover:bg-slate-50"
                        >
                          <input
                            type="checkbox"
                            className="mt-0.5 accent-emerald-700"
                            checked={selected[dimension.key].includes(
                              category.code,
                            )}
                            onChange={() =>
                              toggle(dimension.key, category.code)
                            }
                          />
                          <span>{category.label}</span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                );
              })}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="font-semibold text-slate-900">Check my matches</h2>
              <p className="mt-1 text-xs text-slate-500">
                Paste the profile ID shown after saving your profile. Filters
                only narrow the list; they never change a result.
              </p>
              <input
                className={`${fieldClass} mt-3`}
                value={profileId}
                onChange={(event) => setProfileId(event.target.value)}
                placeholder="Profile UUID"
                aria-label="Profile ID"
              />
              <button
                type="button"
                onClick={checkMatches}
                disabled={matching}
                className="mt-3 w-full rounded-lg bg-emerald-700 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
              >
                {matching ? "Checking…" : "Explain my eligibility"}
              </button>
              {matchError ? (
                <p className="mt-2 whitespace-pre-wrap text-xs text-red-700">
                  {matchError}
                </p>
              ) : null}
            </div>
          </aside>

          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-slate-600">
                {loading
                  ? "Loading…"
                  : `${scholarships.length} record${scholarships.length === 1 ? "" : "s"} found`}
              </p>
              <Link
                href="/admin/classifications"
                className="text-xs font-medium text-slate-500 hover:text-emerald-700"
              >
                Admin: add a sourced record →
              </Link>
            </div>

            {error ? (
              <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
                {error}
              </div>
            ) : null}

            {!loading && scholarships.length === 0 && !error ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
                <h2 className="font-semibold text-slate-900">
                  No verified records here yet
                </h2>
                <p className="mx-auto mt-2 max-w-lg text-sm text-slate-600">
                  ScholarFit never invents scholarship records. Every record
                  needs verification metadata and an official URL, so the
                  database starts empty. Add one through the admin page or relax
                  your filters.
                </p>
              </div>
            ) : null}

            {scholarships.map((scholarship) => {
              const match = matches[scholarship.id];
              return (
                <article
                  key={scholarship.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-semibold text-slate-900">
                        {scholarship.title}
                      </h2>
                      <p className="mt-1 text-xs text-slate-500">
                        {scholarship.source_name}
                        {scholarship.source_reference
                          ? ` · ${scholarship.source_reference}`
                          : ""}
                      </p>
                    </div>
                    <span
                      className={
                        scholarship.verification_status === "verified"
                          ? "rounded-full border border-emerald-200 bg-emerald-100 px-3 py-1 text-xs font-medium text-emerald-800"
                          : "rounded-full border border-amber-200 bg-amber-100 px-3 py-1 text-xs font-medium text-amber-800"
                      }
                    >
                      {scholarship.verification_status === "verified"
                        ? "Verified record"
                        : "Not verified yet"}
                    </span>
                  </div>

                  {scholarship.application_deadline ? (
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${DEADLINE_STYLES[scholarship.deadline_status]}`}
                      >
                        {scholarship.deadline_label}
                      </span>
                      <span className="text-xs text-slate-500">
                        Closes {formatDeadline(scholarship.application_deadline)}
                        {scholarship.deadline_notes
                          ? ` · ${scholarship.deadline_notes}`
                          : ""}
                      </span>
                    </div>
                  ) : (
                    <p className="mt-3 text-xs text-slate-500">
                      No application deadline recorded — confirm dates on the
                      official portal.
                    </p>
                  )}

                  {scholarship.description ? (
                    <p className="mt-3 text-sm text-slate-600">
                      {scholarship.description}
                    </p>
                  ) : null}

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {scholarship.categories.map((category) => (
                      <span
                        key={category.id}
                        className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-600"
                      >
                        {category.label}
                      </span>
                    ))}
                  </div>

                  {match ? (
                    <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full border px-3 py-1 text-xs font-semibold ${STATUS_STYLES[match.status]}`}
                        >
                          {STATUS_LABELS[match.status]}
                        </span>
                        <span className="text-xs text-slate-500">
                          ScholarFit assessment — not an official decision
                        </span>
                      </div>
                      <ul className="mt-3 space-y-1.5 text-xs text-slate-700">
                        {match.criteria.slice(0, 4).map((criterion) => (
                          <li key={`${criterion.field}-${criterion.operator}`}>
                            <span className="font-medium">
                              {criterion.result.replace("_", " ")}:
                            </span>{" "}
                            {criterion.reason}
                          </li>
                        ))}
                      </ul>
                      {match.explanation ? (
                        <p className="mt-2 text-xs text-amber-800">
                          {match.explanation}
                        </p>
                      ) : null}
                    </div>
                  ) : null}

                  <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
                    <a
                      href={scholarship.official_url}
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium text-emerald-700 hover:underline"
                    >
                      Official source ↗
                    </a>
                    <span className="text-xs text-slate-400">
                      {scholarship.rules.length} published rule
                      {scholarship.rules.length === 1 ? "" : "s"} recorded
                    </span>
                    <Link
                      href={`/checklists?profile=${encodeURIComponent(profileId)}&slug=${encodeURIComponent(scholarship.slug)}`}
                      className="ml-auto text-xs font-medium text-emerald-700 hover:underline"
                    >
                      Documents needed →
                    </Link>
                    <button
                      type="button"
                      onClick={() => void trackScholarship(scholarship)}
                      disabled={
                        trackingId === scholarship.id ||
                        Boolean(tracked[scholarship.id])
                      }
                      className="ml-auto rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-emerald-400 hover:text-emerald-800 disabled:border-emerald-200 disabled:bg-emerald-50 disabled:text-emerald-700"
                    >
                      {trackingId === scholarship.id
                        ? "Saving…"
                        : (tracked[scholarship.id] ?? "Save to tracker")}
                    </button>
                    {tracked[scholarship.id] ? (
                      <Link
                        href={`/applications?profile=${encodeURIComponent(profileId)}`}
                        className="text-xs font-medium text-emerald-700 hover:underline"
                      >
                        Open tracker →
                      </Link>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </section>
        </div>
      </div>
    </main>
  );
}
