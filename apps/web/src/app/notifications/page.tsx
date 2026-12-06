"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { ApiError, api } from "@/lib/api";
import {
  NOTIFICATION_LABELS,
  NOTIFICATION_STYLES,
  type Notification,
  type NotificationKind,
  type RefreshResponse,
} from "@/types/notification";

function formatDate(value: string | null): string {
  if (!value) return "";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleDateString("en-IN", {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
}

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [noProfile, setNoProfile] = useState(false);

  useEffect(() => {
    void loadList();
    // The inbox loads once for the signed-in student.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadList(): Promise<void> {
    setBusy(true);
    setError("");
    setNoProfile(false);
    try {
      // The profile is resolved from the session — no id anywhere.
      const rows = await api.get<Notification[]>(
        `/api/v1/profiles/me/notifications`,
      );
      setNotifications(rows);
      setStatus(`Loaded ${rows.length} reminder${rows.length === 1 ? "" : "s"}.`);
    } catch (caught) {
      setNotifications([]);
      if (caught instanceof ApiError && caught.status === 404) {
        setNoProfile(true);
      } else {
        setError(
          caught instanceof ApiError
            ? caught.message
            : "Could not load reminders.",
        );
      }
      setStatus("");
    } finally {
      setBusy(false);
      setLoaded(true);
    }
  }

  async function refresh(): Promise<void> {
    setBusy(true);
    setError("");
    try {
      const result = await api.post<RefreshResponse>(
        `/api/v1/profiles/me/notifications/refresh`,
        {},
      );
      setNotifications(result.notifications);
      setStatus(
        result.created === 0
          ? "You are up to date. No new reminders."
          : `Added ${result.created} new reminder${result.created === 1 ? "" : "s"}.`,
      );
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 404) {
        setNoProfile(true);
      } else {
        setError(
          caught instanceof ApiError ? caught.message : "Could not refresh reminders.",
        );
      }
      setStatus("");
    } finally {
      setBusy(false);
    }
  }

  async function markRead(item: Notification): Promise<void> {
    setBusy(true);
    setError("");
    try {
      const updated = await api.patch<Notification>(
        `/api/v1/notifications/${item.id}`,
        { read: true },
      );
      setNotifications((current) =>
        current.map((row) => (row.id === updated.id ? updated : row)),
      );
    } catch (caught) {
      setError(
        caught instanceof ApiError ? caught.message : "Could not update reminder.",
      );
    } finally {
      setBusy(false);
    }
  }

  const unreadCount = notifications.filter((item) => item.read_at === null).length;

  return (
    <main className="min-h-screen bg-cream px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-4xl">
        <Link
          href="/scholarships"
          className="text-sm text-brand-700 hover:underline"
        >
          ← Back to scholarships
        </Link>

        <header className="mt-6">
          <span className="rounded-full bg-brand-100 px-4 py-1 text-sm font-medium text-brand-800">
            Reminders
          </span>
          <h1 className="display-heading mt-3 text-3xl font-bold text-slate-900 sm:text-4xl">
            My reminders
          </h1>
          <p className="mt-2 max-w-3xl text-slate-600">
            Private, in-app reminders built from your application deadlines and the
            documents you still need. ScholarFit never sends or publishes your
            personal details.
          </p>
        </header>

      <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={refresh}
            disabled={busy}
            className="rounded-lg bg-brand-700 px-4 py-2 font-medium text-white transition hover:bg-brand-800 disabled:opacity-60"
          >
            {busy ? "Working…" : "Refresh reminders"}
          </button>
          <p className="text-sm text-slate-500">
            Refreshing derives new reminders from your current profile, document
            checklist and application tracker. Existing reminders are never
            duplicated.
          </p>
        </div>
      </section>

      {status ? (
        <p className="mt-5 inline-flex rounded-full bg-brand-100 px-3 py-1 text-sm font-medium text-brand-800">
          {status}
        </p>
      ) : null}
      {error ? (
        <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {error}
        </div>
      ) : null}
      {noProfile ? (
        <div className="mt-5 rounded-xl border border-brand-200 bg-brand-50 p-4 text-sm text-brand-900">
          No profile saved yet.{" "}
          <Link href="/profile" className="font-semibold underline">
            Create your profile
          </Link>{" "}
          first — it takes about two minutes — then your reminders appear here.
        </div>
      ) : null}

      {notifications.length > 0 ? (
        <section className="mt-8">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-semibold text-slate-900">
              Reminder inbox
            </h2>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-sm text-slate-600">
              {unreadCount} unread
            </span>
          </div>
          <ul className="space-y-4">
            {notifications.map((item) => (
              <li
                key={item.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md"
              >
                <div className="flex flex-wrap items-center gap-3">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${
                      NOTIFICATION_STYLES[item.kind as NotificationKind] ??
                      "bg-cream text-slate-700 ring-slate-200"
                    }`}
                  >
                    {NOTIFICATION_LABELS[item.kind as NotificationKind] ??
                      item.kind}
                  </span>
                  {item.read_at ? (
                    <span className="text-xs text-slate-400">Read</span>
                  ) : (
                    <span className="rounded-full bg-brand-100 px-2 py-0.5 text-xs font-semibold text-brand-800">
                      New
                    </span>
                  )}
                  {item.due_at ? (
                    <span className="text-xs text-slate-500">
                      Due {formatDate(item.due_at)}
                    </span>
                  ) : null}
                </div>
                <h3 className="mt-3 text-lg font-semibold text-slate-900">
                  {item.title}
                </h3>
                <p className="mt-1 text-sm text-slate-600">{item.body}</p>
                <div className="mt-4 flex flex-wrap gap-3 text-sm">
                  {item.link ? (
                    <Link
                      href={item.link}
                      className="font-medium text-brand-700 hover:text-brand-800"
                    >
                      Open related page →
                    </Link>
                  ) : null}
                  {item.read_at === null ? (
                    <button
                      type="button"
                      onClick={() => markRead(item)}
                      disabled={busy}
                      className="font-medium text-slate-600 hover:text-slate-900 disabled:opacity-60"
                    >
                      Mark as read
                    </button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {loaded && !busy && notifications.length === 0 && !error && !noProfile ? (
        <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <h2 className="font-semibold text-slate-900">No reminders yet</h2>
          <p className="mx-auto mt-2 max-w-lg text-sm text-slate-600">
            Click “Refresh reminders” to check your deadlines and document
            checklist.
          </p>
        </div>
      ) : null}

      <p className="mt-10 text-xs text-slate-500">
        ScholarFit reminders are guidance, not official messages. Always confirm
        dates and requirements on the official scholarship portal. Email
        delivery can be added later without changing your saved reminders.
      </p>
      </div>
    </main>
  );
}
