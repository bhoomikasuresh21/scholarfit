"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { ApiError, api } from "@/lib/api";
import type { Application } from "@/types/application";
import {
  CRITERION_LABELS,
  CRITERION_STYLES,
  RENEWAL_STATUSES,
  RENEWAL_STYLES,
  type Renewal,
  type RenewalListResponse,
  type RenewalStatus,
} from "@/types/renewal";

function formatValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "Not answered";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") return String(value);
  if (Array.isArray(value)) return value.join(", ");
  return String(value);
}

function currentAcademicYear(): string {
  const year = new Date().getFullYear();
  return `${year}-${String((year + 1) % 100).padStart(2, "0")}`;
}

export default function RenewalsPage() {
  const [renewals, setRenewals] = useState<Renewal[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [scholarshipId, setScholarshipId] = useState("");
  const [academicYear, setAcademicYear] = useState("");
  const [notes, setNotes] = useState("");
  const [expanded, setExpanded] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [noProfile, setNoProfile] = useState(false);

  const awardedApplications = applications.filter(
    (item) => item.status === "approved" || item.status === "disbursed",
  );

  // The profile is resolved from the session — no id anywhere.
  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [renewalData, applicationData] = await Promise.all([
        api.get<RenewalListResponse>(`/api/v1/profiles/me/renewals`),
        api.get<Application[]>(`/api/v1/profiles/me/applications`),
      ]);
      setRenewals(renewalData.renewals);
      setApplications(applicationData);
      setMessage("");
    } catch (cause) {
      setRenewals([]);
      setApplications([]);
      if (cause instanceof ApiError && cause.status === 404) {
        setNoProfile(true);
      } else {
        setError(
          cause instanceof ApiError ? cause.message : "Could not load renewals.",
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setAcademicYear(currentAcademicYear());
    void load();
  }, [load]);

  async function startRenewal() {
    if (!scholarshipId || !academicYear.trim()) {
      setError("Choose a scholarship and enter the academic year.");
      return;
    }
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await api.post(`/api/v1/profiles/me/renewals`, {
        scholarship_id: scholarshipId,
        academic_year: academicYear.trim(),
        notes: notes.trim() || null,
      });
      setScholarshipId("");
      setNotes("");
      setMessage("Renewal plan created. Review the published criteria below.");
      await load();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Could not create renewal.");
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(renewal: Renewal, status: RenewalStatus) {
    setSaving(true);
    setError("");
    try {
      await api.patch(
        `/api/v1/profiles/me/renewals/${renewal.id}`,
        { status },
      );
      await load();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Could not update renewal.");
    } finally {
      setSaving(false);
    }
  }

  function toggleDetails(id: string) {
    setExpanded((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    );
  }

  return (
    <main className="min-h-screen bg-cream px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-5xl">
        <Link
          href="/applications"
          className="text-sm text-brand-700 hover:underline"
        >
          ← Back to tracker
        </Link>

        <header className="mt-6">
          <span className="rounded-full bg-brand-100 px-4 py-1 text-sm font-medium text-brand-800">
            Renewals
          </span>
          <h1 className="display-heading mt-3 text-3xl font-bold text-slate-900 sm:text-4xl">
            Renewal assistant
          </h1>
          <p className="mt-2 max-w-3xl text-slate-600">
            For scholarships already awarded to you. ScholarFit re-checks the
            scheme&apos;s published rules against your saved profile and suggests
            documents — it never decides an official renewal.
          </p>
        </header>

      <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="font-semibold text-slate-900">Start a renewal plan</h2>
        {noProfile ? (
          <p className="mt-3 rounded-xl border border-brand-200 bg-brand-50 p-4 text-sm text-brand-900">
            No profile saved yet.{" "}
            <Link href="/profile" className="font-semibold underline">
              Create your profile
            </Link>{" "}
            first — it takes about two minutes.
          </p>
        ) : awardedApplications.length > 0 ? (
          <>
            <p className="mt-1 text-xs text-slate-500">
              Only applications you marked approved or amount disbursed can be
              renewed here.
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="text-sm text-slate-700">
                Awarded scholarship
                <select
                  value={scholarshipId}
                  onChange={(event) => setScholarshipId(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                >
                  <option value="">Choose a scholarship</option>
                  {awardedApplications.map((item) => (
                    <option key={item.id} value={item.scholarship_id}>
                      {item.scholarship_title}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm text-slate-700">
                Academic year
                <input
                  value={academicYear}
                  onChange={(event) => setAcademicYear(event.target.value)}
                  placeholder="2026-27"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                />
              </label>
            </div>
            <label className="mt-3 block text-sm text-slate-700">
              Private note (optional)
              <textarea
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                rows={2}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
              />
            </label>
            <button
              type="button"
              onClick={startRenewal}
              disabled={saving}
              className="mt-3 rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-800 disabled:opacity-60"
            >
              {saving ? "Saving…" : "Create renewal plan"}
            </button>
          </>
        ) : (
          <p className="mt-3 rounded-lg bg-cream p-3 text-sm text-slate-600">
            No awarded applications yet. Mark a scheme approved or disbursed in
            the <Link className="text-brand-700 underline" href="/applications">application tracker</Link> first.
          </p>
        )}
      </section>

      {error ? (
        <p className="mt-5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error}
        </p>
      ) : null}
      {message ? (
        <p className="mt-5 rounded-lg border border-brand-200 bg-brand-50 p-4 text-sm text-brand-800">
          {message}
        </p>
      ) : null}

      <section className="mt-8 space-y-5">
        {renewals.map((renewal) => {
          const open = expanded.includes(renewal.id);
          return (
            <article
              key={renewal.id}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">
                    {renewal.scholarship_title}
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Academic year {renewal.academic_year} · {renewal.verification_status}
                  </p>
                </div>
                <span
                  className={`rounded-full border px-3 py-1 text-xs font-medium ${RENEWAL_STYLES[renewal.status]}`}
                >
                  {renewal.status_label}
                </span>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <select
                  aria-label={`Renewal stage for ${renewal.scholarship_title}`}
                  value={renewal.status}
                  onChange={(event) =>
                    updateStatus(renewal, event.target.value as RenewalStatus)
                  }
                  disabled={saving}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                >
                  {RENEWAL_STATUSES.map((status) => (
                    <option key={status.value} value={status.value}>
                      {status.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => toggleDetails(renewal.id)}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-700"
                >
                  {open ? "Hide guidance" : "Check published criteria"}
                </button>
                <Link
                  href={`/checklists?slug=${encodeURIComponent(renewal.scholarship_slug)}`}
                  className="rounded-lg border border-brand-200 bg-brand-50 px-3 py-1.5 text-sm font-medium text-brand-800"
                >
                  Documents needed →
                </Link>
                <a
                  href={renewal.official_url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sm font-medium text-brand-700 underline"
                >
                  Official source
                </a>
              </div>

              {renewal.notes ? (
                <p className="mt-4 rounded-lg bg-cream p-3 text-sm text-slate-700">
                  {renewal.notes}
                </p>
              ) : null}

              {open ? (
                <div className="mt-5 border-t border-slate-200 pt-4">
                  <h3 className="text-sm font-semibold text-slate-800">
                    Published criteria re-checked
                  </h3>
                  {renewal.criteria.length === 0 ? (
                    <p className="mt-2 text-sm text-slate-600">
                      No published rules are recorded for this scheme, so no
                      renewal guidance can be given.
                    </p>
                  ) : (
                    <ul className="mt-3 space-y-3">
                      {renewal.criteria.map((criterion, index) => (
                        <li
                          key={`${criterion.field}-${index}`}
                          className="rounded-lg border border-slate-200 p-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-sm font-medium text-slate-800">
                              {criterion.label}
                            </span>
                            <span
                              className={`rounded-full border px-2 py-0.5 text-xs font-medium ${CRITERION_STYLES[criterion.result]}`}
                            >
                              {CRITERION_LABELS[criterion.result]}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-slate-600">
                            Your profile: {formatValue(criterion.student_value)} ·
                            Published requirement:{" "}
                            {formatValue(criterion.required_value)}
                          </p>
                          <p className="mt-1 text-sm text-slate-700">
                            {criterion.reason}
                          </p>
                          {criterion.source ? (
                            <p className="mt-1 text-xs text-slate-500">
                              Source: {criterion.source}
                            </p>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  )}

                  {renewal.document_labels.length > 0 ? (
                    <div className="mt-4">
                      <h3 className="text-sm font-semibold text-slate-800">
                        Documents suggested by these rules
                      </h3>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {renewal.document_labels.map((label) => (
                          <span
                            key={label}
                            className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-700"
                          >
                            {label}
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  <p className="mt-4 text-xs text-slate-500">{renewal.disclaimer}</p>
                </div>
              ) : null}
            </article>
          );
        })}

        {!loading && renewals.length === 0 && !noProfile ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-600">
            <h2 className="font-semibold text-slate-900">
              No renewal plans yet
            </h2>
            <p className="mx-auto mt-2 max-w-lg text-sm">
              Award a scheme in the tracker, then create a plan above.
            </p>
            <Link
              href="/applications"
              className="mt-4 inline-block rounded-lg bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-800"
            >
              Open my tracker →
            </Link>
          </div>
        ) : null}
      </section>
      </div>
    </main>
  );
}
