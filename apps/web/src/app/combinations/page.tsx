"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { ApiError, api } from "@/lib/api";
import { rememberedProfileId, rememberProfileId } from "@/lib/profile-storage";
import type { Scholarship } from "@/types/scholarship";
import {
  COMBINATION_LABELS,
  COMBINATION_STYLES,
  type CombinationCheckResponse,
} from "@/types/combination";

const ELIGIBILITY_LABELS: Record<string, string> = {
  eligible: "Eligible",
  possibly_eligible: "Possibly eligible",
  not_eligible: "Not eligible",
  missing_information: "Missing information",
};

const ELIGIBILITY_STYLES: Record<string, string> = {
  eligible: "bg-emerald-100 text-emerald-800",
  possibly_eligible: "bg-amber-100 text-amber-800",
  not_eligible: "bg-rose-100 text-rose-800",
  missing_information: "bg-slate-200 text-slate-700",
};

export default function CombinationsPage() {
  const [profileId, setProfileId] = useState("");
  const [scholarships, setScholarships] = useState<Scholarship[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [result, setResult] = useState<CombinationCheckResponse | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("profile") ?? rememberedProfileId() ?? "";
    setProfileId(id);
    if (id) rememberProfileId(id);
    void api
      .get<Scholarship[]>("/api/v1/scholarships")
      .then(setScholarships)
      .catch((cause: unknown) =>
        setError(cause instanceof Error ? cause.message : "Could not load scholarships."),
      );
  }, []);

  function toggle(id: string) {
    setSelected((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : current.length < 10
          ? [...current, id]
          : current,
    );
  }

  async function check() {
    setError("");
    setResult(null);
    if (!profileId.trim()) {
      setError("Enter your profile ID or save a profile first.");
      return;
    }
    if (selected.length < 2) {
      setError("Choose at least two scholarships to compare.");
      return;
    }
    setBusy(true);
    try {
      const response = await api.post<CombinationCheckResponse>(
        "/api/v1/combinations/check",
        { profile_id: profileId.trim(), scholarship_ids: selected },
      );
      rememberProfileId(profileId.trim());
      setResult(response);
    } catch (cause) {
      setError(
        cause instanceof ApiError || cause instanceof Error
          ? cause.message
          : "Could not check these scholarships.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-5xl px-6 py-12">
      <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
        Combination checker
      </p>
      <h1 className="mt-2 text-3xl font-bold text-slate-900">
        Can I hold these scholarships together?
      </h1>
      <p className="mt-3 max-w-2xl text-slate-600">
        ScholarFit checks only published combination rules from official
        sources. If no rule has been recorded, the answer is{" "}
        <strong>unknown</strong> — never a guess.
      </p>

      <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <label className="block text-sm font-medium text-slate-700" htmlFor="profile-id">
          Your saved profile ID
        </label>
        <input
          id="profile-id"
          value={profileId}
          onChange={(event) => setProfileId(event.target.value)}
          placeholder="Paste the ID from the profile page"
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
        />
        <p className="mt-2 text-xs text-slate-500">
          Your eligibility for each scheme is checked with the same deterministic
          rules used on the scholarships page.
        </p>

        <h2 className="mt-6 font-semibold text-slate-900">
          Choose two or more scholarships ({selected.length} selected)
        </h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {scholarships.map((scholarship) => {
            const active = selected.includes(scholarship.id);
            return (
              <label
                key={scholarship.id}
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${
                  active
                    ? "border-emerald-400 bg-emerald-50"
                    : "border-slate-200 hover:border-slate-300"
                }`}
              >
                <input
                  type="checkbox"
                  checked={active}
                  onChange={() => toggle(scholarship.id)}
                  className="mt-1"
                />
                <span>
                  <span className="block text-sm font-medium text-slate-900">
                    {scholarship.title}
                  </span>
                  <span className="block text-xs text-slate-500">
                    {scholarship.source_name} · {scholarship.verification_status}
                  </span>
                </span>
              </label>
            );
          })}
          {scholarships.length === 0 ? (
            <p className="text-sm text-slate-500">
              No scholarships are available yet. Records are added only from
              official sources.
            </p>
          ) : null}
        </div>

        <button
          type="button"
          onClick={() => void check()}
          disabled={busy}
          className="mt-6 rounded-lg bg-emerald-700 px-5 py-2.5 font-medium text-white transition hover:bg-emerald-800 disabled:opacity-60"
        >
          {busy ? "Checking…" : "Check combinations"}
        </button>
        {error ? (
          <p className="mt-4 whitespace-pre-line rounded-lg bg-rose-50 p-3 text-sm text-rose-800">
            {error}
          </p>
        ) : null}
      </section>

      {result ? (
        <section className="mt-8 space-y-4">
          <h2 className="text-xl font-semibold text-slate-900">Pair results</h2>
          {result.results.map((pair) => (
            <article
              key={`${pair.scholarship_a_id}:${pair.scholarship_b_id}`}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-slate-900">
                    {pair.scholarship_a_title}
                    <span className="mx-2 text-slate-400">+</span>
                    {pair.scholarship_b_title}
                  </h3>
                  <p className="mt-1 text-sm text-slate-600">
                    Your ScholarFit status:{" "}
                    <span
                      className={`rounded px-2 py-0.5 text-xs ${ELIGIBILITY_STYLES[pair.a_status] ?? ""}`}
                    >
                      {ELIGIBILITY_LABELS[pair.a_status] ?? pair.a_status}
                    </span>{" "}
                    and{" "}
                    <span
                      className={`rounded px-2 py-0.5 text-xs ${ELIGIBILITY_STYLES[pair.b_status] ?? ""}`}
                    >
                      {ELIGIBILITY_LABELS[pair.b_status] ?? pair.b_status}
                    </span>
                  </p>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-sm font-medium ${COMBINATION_STYLES[pair.combination_status]}`}
                >
                  {COMBINATION_LABELS[pair.combination_status]}
                </span>
              </div>
              <p className="mt-3 text-sm text-slate-700">{pair.explanation}</p>
              {pair.notes ? (
                <p className="mt-2 text-sm text-slate-600">{pair.notes}</p>
              ) : null}
              {pair.source ? (
                <a
                  href={pair.source}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-3 inline-block text-sm font-medium text-emerald-700 underline"
                >
                  Read the published source
                </a>
              ) : null}
            </article>
          ))}
          <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
            {result.disclaimer} A ScholarFit eligibility result is not an
            official decision, and not being eligible for one scheme does not by
            itself decide combinability.
          </p>
          <Link
            href="/applications"
            className="inline-block text-sm font-medium text-emerald-700 underline"
          >
            Open my application tracker →
          </Link>
        </section>
      ) : null}
    </main>
  );
}
