"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { ApiError, api } from "@/lib/api";
import type { AdminProfile } from "@/types/admin";
import {
  NOTIFICATION_LABELS,
  NOTIFICATION_STYLES,
  type Notification,
  type NotificationDelivery,
} from "@/types/notification";

const STATUS_STYLES: Record<NotificationDelivery["status"], string> = {
  sent: "bg-emerald-100 text-emerald-800",
  failed: "bg-rose-100 text-rose-800",
  skipped: "bg-slate-100 text-slate-700",
};

function when(value: string | null): string {
  if (!value) return "—";
  return new Date(value).toLocaleString();
}

export default function AdminNotificationsPage() {
  const [profiles, setProfiles] = useState<AdminProfile[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [deliveries, setDeliveries] = useState<NotificationDelivery[]>([]);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  async function loadDeliveries() {
    const rows = await api.get<NotificationDelivery[]>(
      "/api/v1/admin/notifications/deliveries?limit=100",
    );
    setDeliveries(rows);
  }

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [rows, log] = await Promise.all([
          api.get<AdminProfile[]>("/api/v1/admin/profiles"),
          api.get<NotificationDelivery[]>(
            "/api/v1/admin/notifications/deliveries?limit=100",
          ),
        ]);
        if (!active) return;
        setProfiles(rows);
        setDeliveries(log);
      } catch (cause) {
        if (!active) return;
        setError(
          cause instanceof ApiError
            ? cause.message
            : "Could not load the email console.",
        );
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  async function openProfile(profileId: string) {
    setSelectedId(profileId);
    setNotifications([]);
    setError("");
    if (!profileId) return;
    setBusy("loading");
    try {
      const rows = await api.get<Notification[]>(
        `/api/v1/profiles/${profileId}/notifications`,
      );
      setNotifications(rows);
      setStatus(`Loaded ${rows.length} reminders.`);
    } catch (cause) {
      setError(
        cause instanceof ApiError ? cause.message : "Could not load reminders.",
      );
    } finally {
      setBusy(null);
    }
  }

  async function deliver(notificationId: string) {
    setBusy(notificationId);
    setError("");
    try {
      const result = await api.post<NotificationDelivery>(
        `/api/v1/admin/notifications/${notificationId}/deliver`,
        {},
      );
      setStatus(
        result.status === "skipped"
          ? "No email provider is configured; the attempt was logged as skipped."
          : `Delivery ${result.status}${result.message_id ? ` · ${result.message_id}` : ""}.`,
      );
      await Promise.all([loadDeliveries(), openProfile(selectedId)]);
    } catch (cause) {
      setError(
        cause instanceof ApiError ? cause.message : "Could not send the reminder.",
      );
    } finally {
      setBusy(null);
    }
  }

  return (
    <main className="mx-auto max-w-5xl px-6 py-12">
      <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900">
        <p className="font-semibold">Admin only · staff sign-in required</p>
        <p className="mt-1">
          Reminders stay private in the student inbox. Email is opt-in: if no
          provider is configured, an attempt is logged as skipped and nothing is
          sent. ScholarFit reminders are never official notices.
        </p>
      </div>

      <div className="mt-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Email delivery console
          </h1>
          <p className="mt-2 max-w-2xl text-slate-600">
            Review a student&apos;s private reminders, send one by email, and see
            exactly what the provider reported. No API key is shown here.
          </p>
        </div>
        <Link
          href="/admin/documents"
          className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:border-slate-400"
        >
          Document review →
        </Link>
      </div>

      <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <label
          htmlFor="profile"
          className="block text-sm font-medium text-slate-700"
        >
          Student profile
        </label>
        <select
          id="profile"
          value={selectedId}
          onChange={(event) => void openProfile(event.target.value)}
          className="mt-2 w-full max-w-xl rounded-lg border border-slate-300 px-3 py-2"
        >
          <option value="">Select a profile…</option>
          {profiles.map((profile) => (
            <option key={profile.id} value={profile.id}>
              {profile.full_name} · {profile.email}
            </option>
          ))}
        </select>
        {profiles.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">
            No profiles yet. Students appear here after saving a profile while
            signed in.
          </p>
        ) : null}
      </section>

      {status ? <p className="mt-4 text-sm text-emerald-700">{status}</p> : null}
      {error ? (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      ) : null}

      {selectedId ? (
        <section className="mt-8 space-y-3">
          <h2 className="text-lg font-semibold text-slate-900">Reminders</h2>
          {notifications.length === 0 ? (
            <p className="text-sm text-slate-500">
              No reminders stored yet. Ask the student to refresh reminders on
              their Reminders page.
            </p>
          ) : (
            notifications.map((item) => (
              <article
                key={item.id}
                className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${NOTIFICATION_STYLES[item.kind]}`}
                    >
                      {NOTIFICATION_LABELS[item.kind]}
                    </span>
                    <h3 className="mt-2 font-semibold text-slate-900">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-sm text-slate-600">{item.body}</p>
                    <p className="mt-2 text-xs text-slate-500">
                      Last emailed: {when(item.emailed_at)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void deliver(item.id)}
                    disabled={busy !== null}
                    className="rounded-lg bg-emerald-700 px-3 py-2 text-sm font-medium text-white transition hover:bg-emerald-800 disabled:opacity-60"
                  >
                    {busy === item.id ? "Sending…" : "Send email"}
                  </button>
                </div>
              </article>
            ))
          )}
        </section>
      ) : null}

      <section className="mt-10">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">Delivery log</h2>
          <button
            type="button"
            onClick={() => void loadDeliveries().catch(() => setError("Could not refresh log."))}
            className="text-sm font-medium text-emerald-700 hover:text-emerald-800"
          >
            Refresh
          </button>
        </div>
        {deliveries.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">
            No email attempts recorded yet.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">When</th>
                  <th className="px-4 py-3">Recipient</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Provider</th>
                  <th className="px-4 py-3">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {deliveries.map((row) => (
                  <tr key={row.id}>
                    <td className="px-4 py-3 text-slate-600">
                      {when(row.created_at)}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{row.recipient}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-medium ${STATUS_STYLES[row.status]}`}
                      >
                        {row.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{row.provider}</td>
                    <td className="px-4 py-3 text-slate-500">
                      {row.error ?? row.message_id ?? "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
