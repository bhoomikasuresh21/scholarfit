"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { ApiError, api } from "@/lib/api";
import { rememberedProfileId, rememberProfileId } from "@/lib/profile-storage";
import {
  STATUS_LABELS,
  STATUS_STYLES,
} from "@/types/readiness";
import type { Scholarship } from "@/types/scholarship";
import type { TargetedChecklist } from "@/types/targeted";

export default function ChecklistsPage() {
  const [scholarships, setScholarships] = useState<Scholarship[]>([]);
  const [profileId, setProfileId] = useState("");
  const [slug, setSlug] = useState("");
  const [checklist, setChecklist] = useState<TargetedChecklist | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams(window.location.search);
    const fromLink = params.get("profile")?.trim();
    const selectedSlug = params.get("slug")?.trim() ?? "";
    const saved = fromLink || rememberedProfileId() || "";
    setProfileId(saved);
    setSlug(selectedSlug);

    async function load() {
      try {
        const rows = await api.get<Scholarship[]>("/api/v1/scholarships");
        if (active) setScholarships(rows);
      } catch (cause) {
        if (active) {
          setError(
            cause instanceof ApiError
              ? cause.message
              : "Could not load scholarships.",
          );
        }
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  async function loadChecklist() {
    if (!profileId.trim() || !slug) {
      setError("Choose a scholarship and enter your saved profile ID first.");
      return;
    }
    setLoading(true);
    setError("");
    setChecklist(null);
    try {
      const data = await api.get<TargetedChecklist>(
        `/api/v1/scholarships/${encodeURIComponent(slug)}/checklist?profile_id=${encodeURIComponent(profileId.trim())}`,
      );
      setChecklist(data);
      rememberProfileId(profileId.trim());
    } catch (cause) {
      setError(
        cause instanceof ApiError
          ? cause.message
          : "Could not load the targeted checklist.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-4xl px-6 py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Scholarship document checklist
          </h1>
          <p className="mt-2 max-w-2xl text-slate-600">
            ScholarFit suggests documents from a scheme&apos;s published rules.
            It is guidance only — always confirm the exact list on the official
            portal.
          </p>
        </div>
        <Link
          href="/scholarships"
          className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:border-slate-400"
        >
          ← Back to scholarships
        </Link>
      </div>

      <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="grid gap-5 md:grid-cols-2">
          <div>
            <label
              htmlFor="profile"
              className="block text-sm font-medium text-slate-700"
            >
              Saved profile ID
            </label>
            <input
              id="profile"
              value={profileId}
              onChange={(event) => setProfileId(event.target.value)}
              placeholder="Profile UUID"
              className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label
              htmlFor="scholarship"
              className="block text-sm font-medium text-slate-700"
            >
              Scholarship
            </label>
            <select
              id="scholarship"
              value={slug}
              onChange={(event) => setSlug(event.target.value)}
              className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2"
            >
              <option value="">Select a scholarship…</option>
              {scholarships.map((item) => (
                <option key={item.id} value={item.slug}>
                  {item.title}
                </option>
              ))}
            </select>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void loadChecklist()}
          disabled={loading}
          className="mt-5 rounded-lg bg-emerald-700 px-5 py-2.5 font-medium text-white transition hover:bg-emerald-800 disabled:opacity-60"
        >
          {loading ? "Loading…" : "Show my checklist"}
        </button>
        {error ? (
          <p className="mt-3 whitespace-pre-wrap text-sm text-red-700">
            {error}
          </p>
        ) : null}
      </section>

      {checklist ? (
        <section className="mt-8 space-y-4">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
            <h2 className="font-semibold text-emerald-900">
              {checklist.scholarship_title}
            </h2>
            <p className="mt-1 text-sm text-emerald-800">
              {checklist.explanation}
            </p>
          </div>

          {checklist.checklist.length === 0 ? (
            <p className="rounded-xl bg-slate-100 px-4 py-3 text-sm text-slate-600">
              No document types could be derived from this record&apos;s
              published rules. Check the official source for the real checklist.
            </p>
          ) : null}

          {checklist.checklist.map((item) => (
            <article
              key={item.doc_type}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-slate-900">{item.label}</h3>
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
            </article>
          ))}

          <div className="flex flex-wrap gap-4 text-sm">
            <Link
              href={`/readiness?profile=${encodeURIComponent(profileId.trim())}`}
              className="font-medium text-emerald-700 hover:underline"
            >
              Open full readiness checklist →
            </Link>
          </div>
          <p className="text-xs text-slate-500">{checklist.disclaimer}</p>
        </section>
      ) : null}
    </main>
  );
}
