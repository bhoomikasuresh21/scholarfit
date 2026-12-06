"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { ApiError, api } from "@/lib/api";
import { fetchMyProfile } from "@/lib/my-profile";
import {
  DEADLINE_LABELS,
  DEADLINE_STYLES,
  formatDeadline,
  type DeadlineResponse,
} from "@/types/deadline";
import {
  type ChecklistItem,
  COMPONENT_LABELS,
  type DocumentChecklist,
  type ReadinessResponse,
  STATUS_LABELS,
  STATUS_STYLES,
} from "@/types/readiness";

function errorMessage(error: unknown): string {
  return error instanceof ApiError
    ? error.message
    : "Something went wrong. Please try again.";
}

function scoreTone(score: number): string {
  if (score >= 75) return "text-brand-700";
  if (score >= 40) return "text-amber-600";
  return "text-red-600";
}

function humanizeBlockers(
  blockers: string[],
  items: ChecklistItem[] | undefined,
): string[] {
  if (!items) return blockers;
  return blockers.map((blocker) => {
    let text = blocker;
    for (const item of items) {
      text = text.split(item.doc_type).join(item.label);
    }
    return text;
  });
}

export default function ReadinessPage() {
  // Whether the signed-in student has a profile yet. The profile id itself
  // is never shown or passed around — the session resolves it ("me").
  const [hasProfile, setHasProfile] = useState<boolean | null>(null);
  const [checklist, setChecklist] = useState<DocumentChecklist | null>(null);
  const [deadlines, setDeadlines] = useState<DeadlineResponse | null>(null);
  const [readiness, setReadiness] = useState<ReadinessResponse | null>(null);
  const [deadlineAcknowledged, setDeadlineAcknowledged] = useState(false);
  const [applicationPrepared, setApplicationPrepared] = useState(false);
  const [loading, setLoading] = useState(false);
  const [calculating, setCalculating] = useState(false);
  const [busyDoc, setBusyDoc] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadChecklist() {
    setLoading(true);
    setError(null);
    try {
      const [data, deadlineData] = await Promise.all([
        api.get<DocumentChecklist>(`/api/v1/profiles/me/documents`),
        api
          .get<DeadlineResponse>(`/api/v1/profiles/me/deadlines`)
          .catch(() => null),
      ]);
      setChecklist(data);
      setDeadlines(deadlineData);
      setHasProfile(true);
    } catch (caught) {
      setChecklist(null);
      setDeadlines(null);
      setReadiness(null);
      if (caught instanceof ApiError && caught.status === 404) {
        setHasProfile(false);
      } else {
        setError(errorMessage(caught));
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    // Load the signed-in student's checklist right away.
    void fetchMyProfile().then((profile) => {
      if (profile) {
        void loadChecklist();
      } else {
        setHasProfile(false);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function calculate() {
    setCalculating(true);
    setError(null);
    try {
      const data = await api.post<ReadinessResponse>("/api/v1/readiness", {
        profile_id: "me",
        deadline_acknowledged: deadlineAcknowledged,
        application_prepared: applicationPrepared,
      });
      setReadiness(data);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setCalculating(false);
    }
  }

  async function toggleClaim(item: ChecklistItem) {
    setBusyDoc(item.doc_type);
    setError(null);
    try {
      await api.put<ChecklistItem>(
        `/api/v1/profiles/me/documents/${item.doc_type}`,
        { claimed_available: !item.claimed_available },
      );
      await loadChecklist();
      if (readiness) {
        const fresh = await api.post<ReadinessResponse>("/api/v1/readiness", {
          profile_id: "me",
          deadline_acknowledged: deadlineAcknowledged,
          application_prepared: applicationPrepared,
        });
        setReadiness(fresh);
      }
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusyDoc(null);
    }
  }

  const blockers = humanizeBlockers(
    readiness?.blockers ?? [],
    checklist?.checklist,
  );

  // The document checklist on this page already shows every document and
  // its status. Listing each document again here would repeat that whole
  // list, so document blockers are folded into one short line and the
  // section keeps only the other things holding the student back.
  const documentBlockers = blockers.filter((blocker) =>
    /document/i.test(blocker),
  );
  const otherBlockers = blockers.filter(
    (blocker) => !/document/i.test(blocker),
  );

  return (
    <main className="min-h-screen bg-cream px-6 py-12 text-slate-900">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="rounded-full bg-brand-100 px-4 py-1 text-sm font-medium text-brand-800">
              Stage 3
            </span>
            <h1 className="display-heading mt-3 text-3xl font-bold text-slate-900 sm:text-4xl">
              Documents & readiness
            </h1>
            <p className="mt-2 max-w-2xl text-slate-600">
              Mark the documents you have. ScholarFit keeps them separate from
              verified documents when it works out your readiness score.
            </p>
          </div>
          <Link
            href="/profile"
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:border-brand-300"
          >
            ← Student profile
          </Link>
        </div>

        <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          {hasProfile === false ? (
            <p className="text-sm text-slate-700">
              No profile saved yet.{" "}
              <Link href="/profile" className="font-semibold text-brand-700 underline">
                Create your profile
              </Link>{" "}
              first — it takes about two minutes — then your document checklist
              and readiness score appear here.
            </p>
          ) : (
            <>
              <p className="text-sm text-slate-700">
                {loading
                  ? "Loading your document checklist…"
                  : "Your checklist is loaded from your saved profile."}
              </p>
              <button
                type="button"
                disabled={loading}
                onClick={() => void loadChecklist()}
                className="mt-3 rounded-lg bg-brand-700 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? "Loading…" : "Reload checklist"}
              </button>
            </>
          )}
          <p className="mt-2 text-xs text-slate-500">
            Profiles are never listed publicly — this page only ever shows your
            own.
          </p>
        </section>

        {error ? (
          <div className="mt-4 whitespace-pre-line rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            {error}
          </div>
        ) : null}

        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_380px]">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold">Document checklist</h2>
              {checklist ? (
                <p className="text-xs text-slate-500">
                  {checklist.checklist.length} documents for your profile
                </p>
              ) : null}
            </div>

            <div className="mt-4 rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-900">
              <p className="font-semibold">No document uploads — on purpose</p>
              <p className="mt-1">
                You do not need to upload any photos of your documents. This
                checklist only keeps track of which documents you have — just
                tap “I have this” next to a document you have. “Verified”
                means a reviewer has checked your real document. It does not
                mean you uploaded it here.
              </p>
            </div>

            {!checklist ? (
              <p className="mt-4 text-sm text-slate-500">
                The list is based on your profile answers, such as your
                category.
              </p>
            ) : (
              <>
                <div className="mt-3 flex flex-wrap gap-2 text-xs font-medium">
                  <span className="rounded-full bg-red-100 px-3 py-1 text-red-800">
                    {checklist.missing.length} not answered
                  </span>
                  <span className="rounded-full bg-amber-100 px-3 py-1 text-amber-800">
                    {checklist.unverified.length} have it
                  </span>
                  <span className="rounded-full bg-brand-100 px-3 py-1 text-brand-800">
                    {checklist.verified.length} verified
                  </span>
                </div>

                <ul className="mt-4 divide-y divide-slate-100">
                  {checklist.checklist.map((item) => (
                    <li
                      key={item.doc_type}
                      className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start sm:justify-between"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-medium text-slate-900">
                            {item.label}
                          </p>
                          <span
                            className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLES[item.status]}`}
                          >
                            {STATUS_LABELS[item.status]}
                          </span>
                        </div>
                        <p className="mt-1 text-sm text-slate-600">
                          {item.description}
                        </p>
                        {item.verified ? (
                          <p className="mt-1 text-xs text-brand-700">
                            Verified
                            {item.verified_by
                              ? ` by ${item.verified_by}`
                              : ""}
                            {item.verified_at
                              ? ` on ${new Date(item.verified_at).toLocaleDateString()}`
                              : ""}
                            .
                          </p>
                        ) : null}
                        {item.notes ? (
                          <p className="mt-1 text-xs text-slate-500">
                            Note: {item.notes}
                          </p>
                        ) : null}
                      </div>
                      <div className="shrink-0">
                        {item.verified ? (
                          <span className="rounded-lg border border-brand-200 bg-brand-50 px-3 py-2 text-xs font-medium text-brand-800">
                            Proof recorded
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={busyDoc === item.doc_type}
                            onClick={() => void toggleClaim(item)}
                            className={`rounded-lg border px-3 py-2 text-xs font-semibold disabled:opacity-50 ${
                              item.claimed_available
                                ? "border-slate-300 text-slate-700 hover:bg-cream"
                                : "border-brand-600 text-brand-700 hover:bg-brand-50"
                            }`}
                          >
                            {busyDoc === item.doc_type
                              ? "Saving…"
                              : item.claimed_available
                                ? "Clear answer"
                                : "I have this"}
                          </button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>

                <p className="mt-4 rounded-xl bg-cream p-4 text-xs text-slate-500">
                  {checklist.disclaimer} Tapping “I have this” only records
                  what you say. A reviewer checks it separately — this never
                  happens on its own.
                </p>
              </>
            )}
          </section>

          <aside className="space-y-4">
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                ScholarFit Readiness Score
              </p>
              <p
                className={`mt-2 text-5xl font-bold tracking-tight ${
                  readiness ? scoreTone(readiness.score) : "text-slate-400"
                }`}
              >
                {readiness ? readiness.score : "—"}
                <span className="text-xl font-medium text-slate-400"> / 100</span>
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Guidance only — never an official assessment.
              </p>

              <div className="mt-5 space-y-3">
                {(readiness?.components ?? []).map((component) => (
                  <div key={component.name}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700">
                        {COMPONENT_LABELS[component.name] ?? component.name}
                      </span>
                      <span className="text-slate-500">
                        {Math.round(component.score)}%
                      </span>
                    </div>
                    <div className="mt-1 h-2 rounded-full bg-slate-100">
                      <div
                        className="h-2 rounded-full bg-brand-600"
                        style={{ width: `${Math.min(100, component.score)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {readiness ? (
                <div className="mt-5 rounded-xl bg-cream p-4 text-xs text-slate-600">
                  <p>
                    Profile completion:{" "}
                    <strong>{readiness.profile_completion}%</strong>
                  </p>
                  <p className="mt-1">
                    Eligibility information:{" "}
                    <strong>
                      {readiness.information_complete
                        ? "complete"
                        : "some answers missing"}
                    </strong>
                  </p>
                </div>
              ) : null}

              <div className="mt-5 space-y-3 text-sm">
                <label className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={deadlineAcknowledged}
                    onChange={(event) =>
                      setDeadlineAcknowledged(event.target.checked)
                    }
                    className="mt-1 h-4 w-4 accent-brand-700"
                  />
                  <span>
                    I know the application deadline and have noted it.
                  </span>
                </label>
                <label className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={applicationPrepared}
                    onChange={(event) =>
                      setApplicationPrepared(event.target.checked)
                    }
                    className="mt-1 h-4 w-4 accent-brand-700"
                  />
                  <span>My application details are prepared.</span>
                </label>
              </div>

              <button
                type="button"
                disabled={!checklist || calculating}
                onClick={() => void calculate()}
                className="mt-5 w-full rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {calculating ? "Calculating…" : "Calculate readiness"}
              </button>
            </section>

            {readiness ? (
              <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="font-semibold text-slate-900">
                  What is holding you back
                </h2>
                {otherBlockers.length === 0 &&
                documentBlockers.length === 0 ? (
                  <p className="mt-2 text-sm text-brand-700">
                    Nothing is holding you back right now.
                  </p>
                ) : (
                  <ul className="mt-3 space-y-2 text-sm text-slate-600">
                    {otherBlockers.map((blocker) => (
                      <li key={blocker} className="flex gap-2">
                        <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                        <span>{blocker}</span>
                      </li>
                    ))}
                    {documentBlockers.length > 0 ? (
                      <li className="flex gap-2">
                        <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                        <span>
                          {documentBlockers.length === 1
                            ? "One document still needs attention — see your checklist."
                            : `${documentBlockers.length} documents still need attention — see your checklist.`}
                        </span>
                      </li>
                    ) : null}
                  </ul>
                )}
                <p className="mt-4 text-xs text-slate-500">
                  {readiness.disclaimer}
                </p>
              </section>
            ) : null}

            {deadlines ? (
              <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="font-semibold text-slate-900">
                  Upcoming deadlines
                </h2>
                {deadlines.entries.length === 0 ? (
                  <p className="mt-2 text-sm text-slate-600">
                    No deadlines are listed for your matched scholarships yet.
                    Check each official portal before you plan.
                  </p>
                ) : (
                  <ul className="mt-3 space-y-3">
                    {deadlines.entries.map((entry) => (
                      <li
                        key={entry.scholarship_id}
                        className="rounded-xl border border-slate-100 p-3"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${DEADLINE_STYLES[entry.status]}`}
                          >
                            {DEADLINE_LABELS[entry.status]}
                          </span>
                          <span className="text-xs text-slate-500">
                            {formatDeadline(entry.deadline)}
                          </span>
                        </div>
                        <p className="mt-2 text-sm font-medium text-slate-900">
                          {entry.title}
                        </p>
                        <p className="mt-1 text-xs text-slate-600">
                          {entry.label} · ScholarFit match:{" "}
                          {entry.eligibility_status.replace("_", " ")}
                        </p>
                        <a
                          href={entry.official_url}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-2 inline-block text-xs font-medium text-brand-700 hover:underline"
                        >
                          Confirm on the official portal ↗
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="mt-4 text-xs text-slate-500">
                  {deadlines.disclaimer}
                </p>
              </section>
            ) : null}
          </aside>
        </div>
      </div>
    </main>
  );
}
