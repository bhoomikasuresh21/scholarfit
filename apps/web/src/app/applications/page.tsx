"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { ApiError, api } from "@/lib/api";
import { rememberedProfileId, rememberProfileId } from "@/lib/profile-storage";
import {
  APPLICATION_STATUSES,
  APPLICATION_STYLES,
  type Application,
  type ApplicationStatus,
} from "@/types/application";
import { DEADLINE_STYLES, formatDeadline } from "@/types/deadline";

const fieldClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100";

export default function ApplicationsPage() {
  const [profileId, setProfileId] = useState("");
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});

  useEffect(() => {
    const fromLink = new URLSearchParams(window.location.search)
      .get("profile")
      ?.trim();
    const saved = fromLink || rememberedProfileId();
    if (!saved) {
      setLoaded(true);
      return;
    }
    setProfileId(saved);
    void load(saved);
    // The first load intentionally runs once for the remembered profile.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function load(id: string) {
    const clean = id.trim();
    if (!clean) {
      setError("Paste a saved profile ID first.");
      return;
    }
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      const data = await api.get<Application[]>(
        `/api/v1/profiles/${clean}/applications`,
      );
      setApplications(data);
      setNotes(
        Object.fromEntries(data.map((row) => [row.id, row.notes ?? ""])),
      );
      rememberProfileId(clean);
      setProfileId(clean);
      setLoaded(true);
    } catch (problem) {
      setError(
        problem instanceof ApiError
          ? problem.message
          : "Could not load your applications.",
      );
      setLoaded(true);
    } finally {
      setLoading(false);
    }
  }

  async function changeStatus(
    application: Application,
    status: ApplicationStatus,
  ) {
    setBusyId(application.id);
    setError(null);
    setNotice(null);
    try {
      const updated = await api.patch<Application>(
        `/api/v1/profiles/${application.profile_id}/applications/${application.id}`,
        { status },
      );
      setApplications((rows) =>
        rows.map((row) => (row.id === updated.id ? updated : row)),
      );
      setNotice(`"${updated.scholarship_title}" is now ${updated.status_label}.`);
    } catch (problem) {
      setError(
        problem instanceof ApiError
          ? problem.message
          : "Could not update this application.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function saveNotes(application: Application) {
    setBusyId(application.id);
    setError(null);
    setNotice(null);
    try {
      const value = notes[application.id]?.trim();
      const updated = await api.patch<Application>(
        `/api/v1/profiles/${application.profile_id}/applications/${application.id}`,
        { notes: value ? value : null },
      );
      setApplications((rows) =>
        rows.map((row) => (row.id === updated.id ? updated : row)),
      );
      setNotes((current) => ({
        ...current,
        [updated.id]: updated.notes ?? "",
      }));
      setNotice("Private note saved.");
    } catch (problem) {
      setError(
        problem instanceof ApiError
          ? problem.message
          : "Could not save the note.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function remove(application: Application) {
    if (
      !window.confirm(
        `Remove "${application.scholarship_title}" from your tracker? This does not cancel any official application.`,
      )
    ) {
      return;
    }
    setBusyId(application.id);
    setError(null);
    setNotice(null);
    try {
      await api.delete(
        `/api/v1/profiles/${application.profile_id}/applications/${application.id}`,
      );
      setApplications((rows) => rows.filter((row) => row.id !== application.id));
      setNotice("Removed from your tracker.");
    } catch (problem) {
      setError(
        problem instanceof ApiError
          ? problem.message
          : "Could not remove this application.",
      );
    } finally {
      setBusyId(null);
    }
  }

  const activeCount = applications.filter(
    (row) => !["rejected", "withdrawn"].includes(row.status),
  ).length;

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-4xl">
        <Link href="/" className="text-sm text-emerald-700 hover:underline">
          ← Back to home
        </Link>

        <header className="mt-6">
          <span className="rounded-full bg-emerald-100 px-4 py-1 text-sm font-medium text-emerald-800">
            Step 4 of the flow
          </span>
          <h1 className="mt-3 text-3xl font-bold text-slate-900">
            My application tracker
          </h1>
          <p className="mt-2 max-w-3xl text-slate-600">
            Keep your own progress in one place, from interested to applied and
            decided. These are your notes, not an official status — always
            confirm the real outcome on the official portal.
          </p>
        </header>

        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <label
            htmlFor="tracker-profile"
            className="text-sm font-medium text-slate-800"
          >
            Profile ID
          </label>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <input
              id="tracker-profile"
              className={fieldClass}
              value={profileId}
              onChange={(event) => setProfileId(event.target.value)}
              placeholder="Paste the UUID shown after saving your profile"
            />
            <button
              type="button"
              onClick={() => void load(profileId)}
              disabled={loading}
              className="rounded-lg bg-emerald-700 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
            >
              {loading ? "Loading…" : "Load tracker"}
            </button>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            Your browser remembers this ID. This tracker contains no Aadhaar,
            bank details or certificate images.
          </p>
        </div>

        {error ? (
          <div className="mt-4 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
            {error}
          </div>
        ) : null}
        {notice ? (
          <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
            {notice}
          </div>
        ) : null}

        {loaded && !loading && applications.length === 0 && !error ? (
          <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <h2 className="font-semibold text-slate-900">
              No applications tracked yet
            </h2>
            <p className="mx-auto mt-2 max-w-lg text-sm text-slate-600">
              Open a scholarship, check the eligibility reasons, then choose
              “Save to tracker”. You can add a private note at every step.
            </p>
            <Link
              href={
                profileId
                  ? `/scholarships?profile=${encodeURIComponent(profileId)}`
                  : "/scholarships"
              }
              className="mt-4 inline-block rounded-lg bg-emerald-700 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              Find scholarships →
            </Link>
          </div>
        ) : null}

        {applications.length > 0 ? (
          <p className="mt-6 text-sm text-slate-600">
            {applications.length} tracked · {activeCount} still active
          </p>
        ) : null}

        <div className="mt-3 space-y-4">
          {applications.map((application) => {
            const busy = busyId === application.id;
            return (
              <article
                key={application.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900">
                      {application.scholarship_title}
                    </h2>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={`rounded-full border px-2.5 py-1 font-semibold ${APPLICATION_STYLES[application.status]}`}
                      >
                        {application.status_label}
                      </span>
                      {application.application_deadline ? (
                        <span
                          className={`rounded-full border px-2.5 py-1 font-medium ${DEADLINE_STYLES[application.deadline_status]}`}
                        >
                          {application.deadline_label} · closes{" "}
                          {formatDeadline(application.application_deadline)}
                        </span>
                      ) : (
                        <span className="text-slate-500">
                          No published deadline recorded
                        </span>
                      )}
                    </div>
                  </div>
                  <span
                    className={
                      application.verification_status === "verified"
                        ? "rounded-full border border-emerald-200 bg-emerald-100 px-3 py-1 text-xs font-medium text-emerald-800"
                        : "rounded-full border border-amber-200 bg-amber-100 px-3 py-1 text-xs font-medium text-amber-800"
                    }
                  >
                    {application.verification_status === "verified"
                      ? "Verified record"
                      : "Record not verified yet"}
                  </span>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-[220px_1fr]">
                  <div>
                    <label
                      htmlFor={`status-${application.id}`}
                      className="text-xs font-semibold uppercase tracking-wide text-slate-500"
                    >
                      My stage
                    </label>
                    <select
                      id={`status-${application.id}`}
                      className={`${fieldClass} mt-1`}
                      value={application.status}
                      disabled={busy}
                      onChange={(event) =>
                        void changeStatus(
                          application,
                          event.target.value as ApplicationStatus,
                        )
                      }
                    >
                      {APPLICATION_STATUSES.map((status) => (
                        <option key={status.value} value={status.value}>
                          {status.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor={`notes-${application.id}`}
                      className="text-xs font-semibold uppercase tracking-wide text-slate-500"
                    >
                      Private note
                    </label>
                    <textarea
                      id={`notes-${application.id}`}
                      className={`${fieldClass} mt-1 min-h-20`}
                      value={notes[application.id] ?? ""}
                      onChange={(event) =>
                        setNotes((current) => ({
                          ...current,
                          [application.id]: event.target.value,
                        }))
                      }
                      placeholder="e.g. application number, documents still pending, portal reminder"
                      maxLength={2000}
                    />
                    <button
                      type="button"
                      onClick={() => void saveNotes(application)}
                      disabled={busy}
                      className="mt-2 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                    >
                      Save note
                    </button>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-4 text-sm">
                  <a
                    href={application.official_url}
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-emerald-700 hover:underline"
                  >
                    Official portal ↗
                  </a>
                  <button
                    type="button"
                    onClick={() => void remove(application)}
                    disabled={busy}
                    className="text-xs font-medium text-slate-500 hover:text-red-700 disabled:opacity-60"
                  >
                    Remove from tracker
                  </button>
                </div>
              </article>
            );
          })}
        </div>

        <p className="mt-6 text-xs text-slate-500">
          ScholarFit tracks what you report. It does not submit applications and
          cannot confirm approval or payment. Remove a row at any time; this
          never affects the official application.
        </p>
      </div>
    </main>
  );
}
