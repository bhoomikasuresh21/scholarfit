"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { ApiError, api } from "@/lib/api";
import { rememberProfileId, rememberedProfileId } from "@/lib/profile-storage";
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
  const [profileId, setProfileId] = useState("");
  const [inputId, setInputId] = useState("");
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get("profile");
    const initial = fromUrl ?? rememberedProfileId() ?? "";
    if (initial) {
      setProfileId(initial);
      setInputId(initial);
      void loadList(initial);
    }
  }, []);

  async function loadList(id: string): Promise<void> {
    setBusy(true);
    setError("");
    try {
      const rows = await api.get<Notification[]>(
        `/api/v1/profiles/${id}/notifications`,
      );
      setNotifications(rows);
      setStatus(`Loaded ${rows.length} reminder${rows.length === 1 ? "" : "s"}.`);
      rememberProfileId(id);
    } catch (caught) {
      setNotifications([]);
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Could not load reminders.",
      );
      setStatus("");
    } finally {
      setBusy(false);
    }
  }

  async function refresh(): Promise<void> {
    if (!profileId.trim()) {
      setError("Enter your profile ID first.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await api.post<RefreshResponse>(
        `/api/v1/profiles/${profileId.trim()}/notifications/refresh`,
        {},
      );
      setNotifications(result.notifications);
      setStatus(
        result.created === 0
          ? "You are up to date. No new reminders."
          : `Added ${result.created} new reminder${result.created === 1 ? "" : "s"}.`,
      );
      rememberProfileId(profileId.trim());
    } catch (caught) {
      setError(
        caught instanceof ApiError ? caught.message : "Could not refresh reminders.",
      );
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

  function openProfile(id: string): void {
    const clean = id.trim();
    if (!clean) return;
    setProfileId(clean);
    setInputId(clean);
    void loadList(clean);
  }

  const unreadCount = notifications.filter((item) => item.read_at === null).length;

  return (
    <main className="mx-auto max-w-4xl px-6 py-10">
      <h1 className="text-3xl font-bold tracking-tight text-slate-900">
        My reminders
      </h1>
      <p className="mt-2 max-w-2xl text-slate-600">
        Private, in-app reminders built from your application deadlines and the
        documents you still need. ScholarFit never sends or publishes your
        personal details.
      </p>

      <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <label
          htmlFor="profile-id"
          className="block text-sm font-medium text-slate-700"
        >
          Your saved profile ID
        </label>
        <div className="mt-2 flex flex-wrap gap-3">
          <input
            id="profile-id"
            value={inputId}
            onChange={(event) => setInputId(event.target.value)}
            placeholder="Paste the profile ID shown on your profile page"
            className="min-w-72 flex-1 rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
          />
          <button
            type="button"
            onClick={() => openProfile(inputId)}
            disabled={busy}
            className="rounded-lg bg-slate-800 px-4 py-2 font-medium text-white transition hover:bg-slate-900 disabled:opacity-60"
          >
            Open
          </button>
          <button
            type="button"
            onClick={refresh}
            disabled={busy || !profileId}
            className="rounded-lg bg-emerald-700 px-4 py-2 font-medium text-white transition hover:bg-emerald-800 disabled:opacity-60"
          >
            {busy ? "Working…" : "Refresh reminders"}
          </button>
        </div>
        <p className="mt-3 text-sm text-slate-500">
          Refreshing derives new reminders from your current profile, document
          checklist and application tracker. Existing reminders are never
          duplicated.
        </p>
      </section>

      {status ? <p className="mt-5 text-sm text-emerald-700">{status}</p> : null}
      {error ? (
        <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {error}
        </div>
      ) : null}

      {profileId && notifications.length > 0 ? (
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
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-center gap-3">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${
                      NOTIFICATION_STYLES[item.kind as NotificationKind] ??
                      "bg-slate-50 text-slate-700 ring-slate-200"
                    }`}
                  >
                    {NOTIFICATION_LABELS[item.kind as NotificationKind] ??
                      item.kind}
                  </span>
                  {item.read_at ? (
                    <span className="text-xs text-slate-400">Read</span>
                  ) : (
                    <span className="text-xs font-medium text-emerald-700">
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
                      className="font-medium text-emerald-700 hover:text-emerald-800"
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

      {profileId && !busy && notifications.length === 0 && !error ? (
        <p className="mt-8 rounded-xl border border-dashed border-slate-300 p-6 text-center text-slate-500">
          No reminders yet. Click “Refresh reminders” to check your deadlines and
          document checklist.
        </p>
      ) : null}

      <p className="mt-10 text-xs text-slate-500">
        ScholarFit reminders are guidance, not official messages. Always confirm
        dates and requirements on the official scholarship portal. Email
        delivery can be added later without changing your saved reminders.
      </p>
    </main>
  );
}
