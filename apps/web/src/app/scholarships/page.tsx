"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { SchemeCard } from "@/components/SchemeCard";
import { ChevronDownIcon } from "@/components/icons";
import { ApiError, api } from "@/lib/api";
import { rememberedProfileId, rememberProfileId } from "@/lib/profile-storage";
import { currentUser } from "@/lib/session";
import type { Application } from "@/types/application";
import {
  DIMENSIONS,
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
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100";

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
  const [matchesChecked, setMatchesChecked] = useState(false);
  const [matching, setMatching] = useState(false);
  const [matchError, setMatchError] = useState<string | null>(null);
  const [eligibleOnly, setEligibleOnly] = useState(true);
  const [tracked, setTracked] = useState<Record<string, string>>({});
  const [trackingId, setTrackingId] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [showProfileIdForm, setShowProfileIdForm] = useState(false);
  const [openFilters, setOpenFilters] = useState<Record<Dimension, boolean>>({
    education_level: true,
    scholarship_type: true,
    student_group: true,
    geographic_coverage: true,
    provider: true,
    course_field: true,
  });
  const autoCheckedRef = useRef(false);

  useEffect(() => {
    api
      .get<ClassificationCategory[]>("/api/v1/classifications")
      .then(setCategories)
      .catch((problem: unknown) =>
        setError(
          problem instanceof ApiError ? problem.message : "Could not load filters.",
        ),
      );

    void currentUser().then((account) => {
      setIsAdmin(account?.role === "admin");
    });

    const fromLink = new URLSearchParams(window.location.search)
      .get("profile")
      ?.trim();
    const saved = fromLink || rememberedProfileId();
    if (saved) {
      setProfileId(saved);
      rememberProfileId(saved);
      // Arriving with a saved profile: check eligibility right away, so the
      // student lands on their eligible schemes instead of a form.
      if (!autoCheckedRef.current) {
        autoCheckedRef.current = true;
        void checkMatches(saved);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

  function toggleFilterSection(dimension: Dimension) {
    setOpenFilters((current) => ({
      ...current,
      [dimension]: !current[dimension],
    }));
  }

  function clearFilters() {
    setSelected(emptySelected);
    setQuery("");
  }

  async function checkMatches(id?: string) {
    const target = (id ?? profileId).trim();
    if (!target) {
      setMatchError("Create a profile first — it takes about two minutes.");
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
        profile_id: target,
        filters,
      });
      setMatches(
        Object.fromEntries(
          data.results.map((result) => [result.scholarship_id, result]),
        ),
      );
      setMatchesChecked(true);
      rememberProfileId(target);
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
      setMatchError("Save a profile first, then save a scholarship.");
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

  const visibleScholarships =
    matchesChecked && eligibleOnly
      ? scholarships.filter((scholarship) => {
          const match = matches[scholarship.id];
          return (
            match &&
            (match.status === "eligible" || match.status === "possibly_eligible")
          );
        })
      : scholarships;

  const eligibleCount = scholarships.filter((scholarship) => {
    const match = matches[scholarship.id];
    return (
      match &&
      (match.status === "eligible" || match.status === "possibly_eligible")
    );
  }).length;

  return (
    <main className="min-h-screen bg-cream px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-6xl">
        <Link href="/" className="text-sm text-brand-700 hover:underline">
          ← Back to home
        </Link>

        <header className="mt-6">
          <span className="rounded-full bg-brand-100 px-4 py-1 text-sm font-medium text-brand-800">
            Step 2 of the flow
          </span>
          <h1 className="display-heading mt-3 text-3xl font-bold text-slate-900 sm:text-4xl">
            Find scholarships and schemes
          </h1>
          <p className="mt-2 max-w-3xl text-slate-600">
            Save your profile once, and ScholarFit checks every published rule
            against it — then shows you the schemes you are eligible for, with
            the documents each one needs and an Apply Now link to its official
            portal. Status is decided by rules, never by an AI guess.
          </p>
        </header>

        <div className="mt-8 grid gap-6 lg:grid-cols-[290px_1fr]">
          <aside className="space-y-4">
            {!(matchesChecked && eligibleOnly) ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <h2 className="font-semibold text-slate-900">Filters</h2>
                  {activeFilterCount > 0 ? (
                    <button
                      type="button"
                      onClick={clearFilters}
                      className="text-xs font-medium text-brand-700 hover:underline"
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
                  const open = openFilters[dimension.key];
                  const chosen = selected[dimension.key].length;
                  return (
                    <div key={dimension.key} className="mt-5 border-t border-slate-100 pt-4 first:border-t-0 first:pt-0">
                      <button
                        type="button"
                        onClick={() => toggleFilterSection(dimension.key)}
                        aria-expanded={open}
                        className="flex w-full items-center justify-between text-left"
                      >
                        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                          {dimension.label}
                          {chosen > 0 ? (
                            <span className="ml-2 rounded-full bg-brand-100 px-2 py-0.5 text-[11px] font-bold text-brand-800">
                              {chosen}
                            </span>
                          ) : null}
                        </span>
                        <ChevronDownIcon
                          className={`h-4 w-4 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`}
                        />
                      </button>
                      {open ? (
                        <div className="mt-2 space-y-1">
                          {options.map((category) => (
                            <label
                              key={category.id}
                              className="flex cursor-pointer items-start gap-2 rounded px-1 py-1 text-sm text-slate-700 hover:bg-cream"
                            >
                              <input
                                type="checkbox"
                                className="mt-0.5 accent-brand-700"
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
                      ) : null}
                    </div>
                  );
                })}
              </div>
            ) : null}

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="font-semibold text-slate-900">
                Check my eligibility
              </h2>
              {profileId ? (
                <>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">
                    Using your saved profile — matches are checked against
                    every published rule.
                  </p>
                  <p className="mt-2 truncate rounded-lg bg-cream px-3 py-2 font-mono text-xs text-slate-600">
                    {profileId}
                  </p>
                  <button
                    type="button"
                    onClick={() => void checkMatches()}
                    disabled={matching}
                    className="mt-3 w-full rounded-lg bg-brand-700 px-3 py-2 text-sm font-semibold text-white transition hover:bg-brand-800 disabled:opacity-60"
                  >
                    {matching
                      ? "Checking…"
                      : matchesChecked
                        ? "Check again"
                        : "Check my eligibility"}
                  </button>
                  {matchesChecked ? (
                    <p className="mt-2 text-xs text-slate-500">
                      {eligibleCount} of {scholarships.length} scheme
                      {scholarships.length === 1 ? "" : "s"} match your
                      profile.
                    </p>
                  ) : null}
                  <Link
                    href="/profile"
                    className="mt-3 block text-center text-xs font-medium text-brand-700 hover:underline"
                  >
                    Edit my profile →
                  </Link>
                </>
              ) : (
                <>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">
                    No profile saved in this browser yet. Create one first —
                    it takes about two minutes — then come back here to see
                    the schemes you are eligible for.
                  </p>
                  <Link
                    href="/profile"
                    className="mt-3 block rounded-lg bg-brand-700 px-3 py-2 text-center text-sm font-semibold text-white transition hover:bg-brand-800"
                  >
                    Create my profile →
                  </Link>
                  <button
                    type="button"
                    onClick={() => setShowProfileIdForm((show) => !show)}
                    aria-expanded={showProfileIdForm}
                    className="mt-3 w-full text-center text-xs font-medium text-brand-700 hover:underline"
                  >
                    {showProfileIdForm
                      ? "Hide the profile ID field"
                      : "I already have a profile ID"}
                  </button>
                  {showProfileIdForm ? (
                    <div className="mt-3">
                      <input
                        className={fieldClass}
                        value={profileId}
                        onChange={(event) =>
                          setProfileId(event.target.value)
                        }
                        placeholder="Profile UUID"
                        aria-label="Profile ID"
                      />
                      <button
                        type="button"
                        onClick={() => void checkMatches()}
                        disabled={matching || !profileId.trim()}
                        className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-cream disabled:opacity-60"
                      >
                        {matching ? "Checking…" : "Check my eligibility"}
                      </button>
                    </div>
                  ) : null}
                </>
              )}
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
                  : matchesChecked && eligibleOnly
                    ? `${visibleScholarships.length} eligible scheme${visibleScholarships.length === 1 ? "" : "s"} for you (of ${scholarships.length} total)`
                    : `${scholarships.length} record${scholarships.length === 1 ? "" : "s"} found`}
              </p>
              <div className="flex items-center gap-3">
                {matchesChecked ? (
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                    <input
                      type="checkbox"
                      className="accent-brand-700"
                      checked={eligibleOnly}
                      onChange={(event) =>
                        setEligibleOnly(event.target.checked)
                      }
                    />
                    Only show schemes I&apos;m eligible for
                  </label>
                ) : null}
                {isAdmin ? (
                  <Link
                    href="/admin/classifications"
                    className="text-xs font-medium text-slate-500 hover:text-brand-700"
                  >
                    Admin: add a sourced record →
                  </Link>
                ) : null}
              </div>
            </div>

            {error ? (
              <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
                {error}
              </div>
            ) : null}

            {!loading && visibleScholarships.length === 0 && !error ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
                {matchesChecked && eligibleOnly ? (
                  <>
                    <h2 className="font-semibold text-slate-900">
                      No eligible schemes in this list
                    </h2>
                    <p className="mx-auto mt-2 max-w-lg text-sm text-slate-600">
                      None of the schemes shown match your profile on the
                      published rules. Turn off “Only show schemes I&apos;m
                      eligible for” to see every scheme with the reason it did
                      not match, or add more details to your profile.
                    </p>
                    <button
                      type="button"
                      onClick={() => setEligibleOnly(false)}
                      className="mt-4 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-cream"
                    >
                      Show all schemes with reasons
                    </button>
                  </>
                ) : (
                  <>
                    <h2 className="font-semibold text-slate-900">
                      No verified records here yet
                    </h2>
                    <p className="mx-auto mt-2 max-w-lg text-sm text-slate-600">
                      ScholarFit never invents scholarship records. Every
                      record needs verification metadata and an official URL,
                      so the database starts empty. Add one through the admin
                      page or relax your filters.
                    </p>
                  </>
                )}
              </div>
            ) : null}

            {visibleScholarships.map((scholarship) => (
              <SchemeCard
                key={scholarship.id}
                scholarship={scholarship}
                match={matches[scholarship.id] ?? null}
                profileId={profileId}
                onTrack={(item) => void trackScholarship(item)}
                tracking={trackingId === scholarship.id}
                trackedLabel={tracked[scholarship.id] ?? null}
                showDocuments={matchesChecked}
              />
            ))}
          </section>
        </div>
      </div>
    </main>
  );
}
