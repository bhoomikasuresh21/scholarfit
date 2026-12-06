"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { ApiError, api } from "@/lib/api";
import { portalUrlFor } from "@/lib/portal";
import {
  APPLICATION_STATUSES,
  APPLICATION_STYLES,
  type Application,
  type ApplicationStatus,
} from "@/types/application";
import { DEADLINE_STYLES, formatDeadline } from "@/types/deadline";

const fieldClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100";

// ScholarFit cannot fetch a student's status from any official portal —
// NSP, SSP Karnataka and AICTE offer no public API for that. So each card
// shows a guided "check it yourself" step instead, using only the
// official_url already recorded for the scheme. The steps come from the
// portal's own published login flow; no URL is invented here.
function portalGuide(officialUrl: string): { portal: string; steps: string[] } {
  let host = "";
  try {
    host = new URL(officialUrl).hostname.toLowerCase();
  } catch {
    host = "";
  }
  if (host.includes("scholarships.gov.in")) {
    return {
      portal: "National Scholarship Portal (NSP)",
      steps: [
        "Open the link below and log in with your OTR ID and password.",
        "Open “Check Your Status” on your dashboard.",
        "Pick this scheme and read the stage shown — for example, pending at your institute, under verification, or approved.",
        "To track payment, use the “Track Your Payment” link on NSP.",
      ],
    };
  }
  if (host.includes("ssp.karnataka.gov.in")) {
    return {
      portal: "SSP Karnataka",
      steps: [
        "Open the link below and log in with your SSP Student ID and password.",
        "Open “Year Wise Student Status”.",
        "Pick the academic year and select View.",
        "Payment updates also appear in the DBT Karnataka app, linked from the portal.",
      ],
    };
  }
  if (host.includes("aicte-india.org")) {
    return {
      portal: "AICTE",
      steps: [
        "Open the official link below to read the scheme guidelines.",
        "Most AICTE scholarships are applied for on the National Scholarship Portal (NSP).",
        "Log in to NSP with your OTR ID and password, then open “Check Your Status”.",
      ],
    };
  }
  return {
    portal: "official portal",
    steps: [
      "Open the official link below.",
      "Log in with the account you used to apply.",
      "Open the application status page and read the stage shown.",
    ],
  };
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

// Reminders live only in this browser (localStorage). There is no
// server-side reminder — this just helps the student remember to check.
const REMINDER_KEY = "scholarfit-status-reminders";

function readReminders(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(REMINDER_KEY) ?? "{}") as Record<
      string,
      string
    >;
  } catch {
    return {};
  }
}

export default function ApplicationsPage() {
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [noProfile, setNoProfile] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [reminders, setReminders] = useState<Record<string, string>>({});

  useEffect(() => {
    void load();
    setReminders(readReminders());
    // The tracker loads once for the signed-in student.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function load() {
    setLoading(true);
    setError(null);
    setNoProfile(false);
    setNotice(null);
    try {
      // The profile is resolved from the session — no id anywhere.
      const data = await api.get<Application[]>(
        `/api/v1/profiles/me/applications`,
      );
      setApplications(data);
      setNotes(
        Object.fromEntries(data.map((row) => [row.id, row.notes ?? ""])),
      );
      setLoaded(true);
    } catch (problem) {
      if (problem instanceof ApiError && problem.status === 404) {
        setNoProfile(true);
      } else {
        setError(
          problem instanceof ApiError
            ? problem.message
            : "Could not load your applications.",
        );
      }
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
        `/api/v1/profiles/me/applications/${application.id}`,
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
        `/api/v1/profiles/me/applications/${application.id}`,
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
        `/api/v1/profiles/me/applications/${application.id}`,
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

  function setReminder(applicationId: string) {
    const date = new Date();
    date.setDate(date.getDate() + 7);
    const next = {
      ...reminders,
      [applicationId]: date.toISOString().slice(0, 10),
    };
    setReminders(next);
    try {
      localStorage.setItem(REMINDER_KEY, JSON.stringify(next));
    } catch {
      // Private browsing can block storage; the reminder is a nicety.
    }
  }

  function clearReminder(applicationId: string) {
    const next = { ...reminders };
    delete next[applicationId];
    setReminders(next);
    try {
      localStorage.setItem(REMINDER_KEY, JSON.stringify(next));
    } catch {
      // Private browsing can block storage; the reminder is a nicety.
    }
  }

  const activeCount = applications.filter(
    (row) => !["rejected", "withdrawn"].includes(row.status),
  ).length;

  return (
    <main className="min-h-screen bg-cream px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-4xl">
        <Link href="/" className="text-sm text-brand-700 hover:underline">
          ← Back to home
        </Link>

        <header className="mt-6">
          <span className="rounded-full bg-brand-100 px-4 py-1 text-sm font-medium text-brand-800">
            Step 4 of the flow
          </span>
          <h1 className="display-heading mt-3 text-3xl font-bold text-slate-900 sm:text-4xl">
            My application tracker
          </h1>
          <p className="mt-2 max-w-3xl text-slate-600">
            Keep your own notes for each scholarship you saved. The stages
            here are what you entered. They are not the official status —
            always check the real status on the official portal.
          </p>
        </header>

        {noProfile ? (
          <div className="mt-6 rounded-2xl border border-brand-200 bg-brand-50 p-5 text-sm text-brand-900">
            No profile saved yet.{" "}
            <Link href="/profile" className="font-semibold underline">
              Create your profile
            </Link>{" "}
            first — it takes about two minutes — then the scholarships you
            save will appear in this tracker.
          </div>
        ) : null}

        {error ? (
          <div className="mt-4 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
            {error}
          </div>
        ) : null}
        {notice ? (
          <div className="mt-4 rounded-2xl border border-brand-200 bg-brand-50 p-4 text-sm text-brand-800">
            {notice}
          </div>
        ) : null}

        {loaded && !loading && applications.length === 0 && !error && !noProfile ? (
          <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <h2 className="font-semibold text-slate-900">
              No applications tracked yet
            </h2>
            <p className="mx-auto mt-2 max-w-lg text-sm text-slate-600">
              Open a scholarship, check if you are eligible, then choose
              “Save to tracker”. You can add a private note to each one.
            </p>
            <Link
              href="/scholarships"
              className="mt-4 inline-block rounded-lg bg-brand-700 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-800"
            >
              Find scholarships →
            </Link>
          </div>
        ) : null}

        {applications.length > 0 ? (
          <div className="mt-6 flex flex-wrap gap-2 text-sm">
            <span className="rounded-full bg-brand-100 px-3 py-1 font-medium text-brand-800">
              {applications.length} tracked
            </span>
            <span className="rounded-full bg-white px-3 py-1 font-medium text-slate-700 ring-1 ring-inset ring-slate-200">
              {activeCount} still active
            </span>
          </div>
        ) : null}

        <div className="mt-3 space-y-4">
          {applications.map((application) => {
            const busy = busyId === application.id;
            const guide = portalGuide(application.official_url);
            const reminder = reminders[application.id];
            const lastUpdated = formatDate(application.updated_at);
            return (
              <article
                key={application.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md"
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
                        ? "rounded-full border border-brand-200 bg-brand-100 px-3 py-1 text-xs font-medium text-brand-800"
                        : "rounded-full border border-amber-200 bg-amber-100 px-3 py-1 text-xs font-medium text-amber-800"
                    }
                  >
                    {application.verification_status === "verified"
                      ? "Verified record"
                      : "Record not verified yet"}
                  </span>
                </div>

                <div className="mt-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    My stage — your note
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {APPLICATION_STATUSES.map((status) => {
                      const active = application.status === status.value;
                      return (
                        <button
                          key={status.value}
                          type="button"
                          onClick={() =>
                            void changeStatus(application, status.value)
                          }
                          disabled={busy || active}
                          aria-pressed={active}
                          className={
                            active
                              ? "rounded-full bg-brand-700 px-3 py-1.5 text-xs font-semibold text-white"
                              : "rounded-full border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-brand-400 hover:text-brand-800 disabled:opacity-60"
                          }
                        >
                          {status.label}
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-2 text-xs text-slate-500">
                    {lastUpdated ? `Last updated ${lastUpdated}. ` : ""}
                    This stage is your own note. ScholarFit does not fetch it
                    from the portal.
                  </p>
                </div>

                <div className="mt-4 rounded-xl border border-brand-100 bg-brand-50/60 p-4">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Check the official status on {guide.portal}
                  </h3>
                  <p className="mt-1 text-sm text-slate-600">
                    ScholarFit cannot fetch your status from the portal. Only
                    the official portal shows the real status.
                  </p>
                  <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-slate-700">
                    {guide.steps.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ol>
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <a
                      href={portalUrlFor(application.official_url)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-brand-700 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-brand-800"
                    >
                      Open {guide.portal} ↗
                    </a>
                    {reminder ? (
                      <span className="text-xs text-slate-600">
                        Reminder set — check again by {formatDate(reminder)}.{" "}
                        <button
                          type="button"
                          onClick={() => clearReminder(application.id)}
                          className="font-medium text-brand-700 underline"
                        >
                          Clear
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setReminder(application.id)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-cream"
                      >
                        Remind me to check in 7 days
                      </button>
                    )}
                  </div>
                  <p className="mt-2 text-xs text-slate-500">
                    Never share your portal password or OTP with anyone.
                    {["interested", "preparing"].includes(application.status) &&
                    application.application_deadline
                      ? ` Applications close ${formatDate(application.application_deadline)} — apply before then.`
                      : ""}
                    {reminder ? " Reminder saved on this device only." : ""}
                  </p>
                </div>

                <div className="mt-4">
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
                    className="mt-2 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-cream disabled:opacity-60"
                  >
                    Save note
                  </button>
                </div>

                <div className="mt-4">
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
          ScholarFit only stores what you report. It does not apply for you,
          and it cannot confirm approval or payment. Removing a row here never
          affects your real application.
        </p>
      </div>
    </main>
  );
}
