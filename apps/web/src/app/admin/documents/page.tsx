"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { ApiError, api } from "@/lib/api";
import { currentUser } from "@/lib/session";
import type { AdminProfile } from "@/types/admin";
import {
  STATUS_LABELS,
  STATUS_STYLES,
  type ChecklistItem,
  type DocumentChecklist,
} from "@/types/readiness";

export default function AdminDocumentsPage() {
  const [profiles, setProfiles] = useState<AdminProfile[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [checklist, setChecklist] = useState<DocumentChecklist | null>(null);
  const [verifiedBy, setVerifiedBy] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [rows, user] = await Promise.all([
          api.get<AdminProfile[]>("/api/v1/admin/profiles"),
          currentUser(),
        ]);
        if (!active) return;
        setProfiles(rows);
        if (user) setVerifiedBy(user.full_name || user.email);
      } catch (cause) {
        if (!active) return;
        setError(
          cause instanceof ApiError
            ? cause.message
            : "Could not load the review queue.",
        );
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  async function loadChecklist(profileId: string) {
    setBusy(true);
    setError("");
    setChecklist(null);
    try {
      const data = await api.get<DocumentChecklist>(
        `/api/v1/profiles/${profileId}/documents`,
      );
      setChecklist(data);
      setStatus(`Loaded ${data.checklist.length} checklist items.`);
    } catch (cause) {
      setError(
        cause instanceof ApiError ? cause.message : "Could not load documents.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function verify(item: ChecklistItem) {
    if (!selectedId) return;
    if (verifiedBy.trim().length < 2) {
      setError("Enter the reviewer name before marking a document verified.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api.post(
        `/api/v1/admin/profiles/${selectedId}/documents/${item.doc_type}/verify`,
        { verified_by: verifiedBy.trim() },
      );
      await loadChecklist(selectedId);
      setStatus(`Marked ${item.label} as verified.`);
    } catch (cause) {
      setError(
        cause instanceof ApiError ? cause.message : "Could not verify document.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-5xl px-6 py-12">
      <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900">
        <p className="font-semibold">Admin only · staff sign-in required</p>
        <p className="mt-1">
          Verification records that a reviewer checked a student&apos;s claim.
          ScholarFit never stores certificate files, and students cannot verify
          their own documents.
        </p>
      </div>

      <div className="mt-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Document review
          </h1>
          <p className="mt-2 max-w-2xl text-slate-600">
            Choose a student profile, then verify documents they have claimed.
            A claim alone earns only half readiness credit until you confirm it.
          </p>
        </div>
        <Link
          href="/admin/classifications"
          className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:border-slate-400"
        >
          Classification admin →
        </Link>
      </div>

      <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <label
          htmlFor="profile"
          className="block text-sm font-medium text-slate-700"
        >
          Student profile
        </label>
        <div className="mt-2 flex flex-wrap gap-3">
          <select
            id="profile"
            value={selectedId}
            onChange={(event) => {
              setSelectedId(event.target.value);
              setChecklist(null);
            }}
            className="min-w-72 flex-1 rounded-lg border border-slate-300 px-3 py-2"
          >
            <option value="">Select a profile…</option>
            {profiles.map((profile) => (
              <option key={profile.id} value={profile.id}>
                {profile.full_name} · {profile.email}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => void loadChecklist(selectedId)}
            disabled={!selectedId || busy}
            className="rounded-lg bg-emerald-700 px-4 py-2 font-medium text-white transition hover:bg-emerald-800 disabled:opacity-60"
          >
            {busy ? "Loading…" : "Open checklist"}
          </button>
        </div>
        {profiles.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">
            No profiles found yet. Students appear here after they save a
            profile while signed in.
          </p>
        ) : null}

        <label
          htmlFor="reviewer"
          className="mt-5 block text-sm font-medium text-slate-700"
        >
          Reviewer name (stored with each verification)
        </label>
        <input
          id="reviewer"
          value={verifiedBy}
          onChange={(event) => setVerifiedBy(event.target.value)}
          placeholder="e.g. ScholarFit Admin"
          className="mt-2 w-full max-w-md rounded-lg border border-slate-300 px-3 py-2"
        />
      </section>

      {status ? (
        <p className="mt-4 text-sm text-emerald-700">{status}</p>
      ) : null}
      {error ? (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      ) : null}

      {checklist ? (
        <section className="mt-8 space-y-4">
          <div className="flex flex-wrap gap-3 text-sm">
            <span className="rounded-full bg-emerald-100 px-3 py-1 text-emerald-800">
              {checklist.verified.length} verified
            </span>
            <span className="rounded-full bg-amber-100 px-3 py-1 text-amber-800">
              {checklist.unverified.length} claimed
            </span>
            <span className="rounded-full bg-red-100 px-3 py-1 text-red-800">
              {checklist.missing.length} missing
            </span>
          </div>

          {checklist.checklist.map((item) => (
            <article
              key={item.doc_type}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-semibold text-slate-900">{item.label}</h2>
                  <p className="mt-1 text-sm text-slate-600">
                    {item.description}
                  </p>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-medium ${STATUS_STYLES[item.status]}`}
                >
                  {STATUS_LABELS[item.status]}
                </span>
              </div>
              {item.notes ? (
                <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">
                  Student note: {item.notes}
                </p>
              ) : null}
              {item.verified ? (
                <p className="mt-3 text-xs text-slate-500">
                  Verified by {item.verified_by ?? "reviewer"}
                  {item.verified_at
                    ? ` on ${new Date(item.verified_at).toLocaleDateString()}`
                    : ""}
                </p>
              ) : null}
              {item.claimed_available && !item.verified ? (
                <button
                  type="button"
                  onClick={() => void verify(item)}
                  disabled={busy}
                  className="mt-4 rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-amber-700 disabled:opacity-60"
                >
                  Mark verified
                </button>
              ) : null}
            </article>
          ))}
          <p className="text-xs text-slate-500">{checklist.disclaimer}</p>
        </section>
      ) : null}
    </main>
  );
}
