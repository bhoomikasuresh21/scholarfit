"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { ApiError, api } from "@/lib/api";
import { DocumentIcon } from "@/components/icons";
import {
  STATUS_LABELS,
  STATUS_STYLES,
} from "@/types/readiness";
import type { Scholarship } from "@/types/scholarship";
import type { TargetedChecklist } from "@/types/targeted";

export default function ChecklistsPage() {
  const [scholarships, setScholarships] = useState<Scholarship[]>([]);
  const [slug, setSlug] = useState("");
  const [checklist, setChecklist] = useState<TargetedChecklist | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [noProfile, setNoProfile] = useState(false);

  useEffect(() => {
    let active = true;
    const selectedSlug =
      new URLSearchParams(window.location.search).get("slug")?.trim() ?? "";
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
    if (selectedSlug) void loadChecklist(selectedSlug);
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadChecklist(selectedSlug: string) {
    if (!selectedSlug) {
      setError("Choose a scholarship first.");
      return;
    }
    setLoading(true);
    setError("");
    setNoProfile(false);
    setChecklist(null);
    try {
      // The profile is resolved from the session — no id in the URL.
      const data = await api.get<TargetedChecklist>(
        `/api/v1/scholarships/${encodeURIComponent(selectedSlug)}/checklist?profile_id=me`,
      );
      setChecklist(data);
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 404) {
        setNoProfile(true);
      } else {
        setError(
          cause instanceof ApiError
            ? cause.message
            : "Could not load the targeted checklist.",
        );
      }
    } finally {
      setLoading(false);
    }
  }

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
            Documents needed
          </span>
          <h1 className="display-heading mt-3 text-3xl font-bold text-slate-900 sm:text-4xl">
            Scholarship document checklist
          </h1>
          <p className="mt-2 max-w-3xl text-slate-600">
            ScholarFit suggests documents from a scheme&apos;s published rules.
            It is guidance only — always confirm the exact list on the official
            portal.
          </p>
        </header>

      <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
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
            className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
          >
            <option value="">Select a scholarship…</option>
            {scholarships.map((item) => (
              <option key={item.id} value={item.slug}>
                {item.title}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={() => void loadChecklist(slug)}
          disabled={loading || !slug}
          className="mt-5 rounded-lg bg-brand-700 px-5 py-2.5 font-medium text-white transition hover:bg-brand-800 disabled:opacity-60"
        >
          {loading ? "Loading…" : "Show my checklist"}
        </button>
        {error ? (
          <p className="mt-3 whitespace-pre-wrap text-sm text-red-700">
            {error}
          </p>
        ) : null}
        {noProfile ? (
          <div className="mt-3 rounded-xl border border-brand-200 bg-brand-50 p-4 text-sm text-brand-900">
            No profile saved yet.{" "}
            <Link href="/profile" className="font-semibold underline">
              Create your profile
            </Link>{" "}
            first — it takes about two minutes — then your document checklist
            appears here.
          </div>
        ) : null}
      </section>

      {!checklist && !loading && !error && !noProfile ? (
        <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <h2 className="font-semibold text-slate-900">
            No checklist open yet
          </h2>
          <p className="mx-auto mt-2 max-w-lg text-sm text-slate-600">
            Choose a scholarship above and press “Show my checklist” to see
            the documents its published rules usually need.
          </p>
        </div>
      ) : null}

      {checklist ? (
        <section className="mt-8 space-y-4">
          <div className="rounded-2xl border border-brand-200 bg-brand-50 p-5">
            <h2 className="font-semibold text-brand-900">
              {checklist.scholarship_title}
            </h2>
            <p className="mt-1 text-sm text-brand-800">
              {checklist.explanation}
            </p>
            <div className="mt-3 flex flex-wrap gap-2 text-xs font-medium">
              <span className="rounded-full bg-red-100 px-3 py-1 text-red-800">
                {checklist.missing.length} missing
              </span>
              <span className="rounded-full bg-amber-100 px-3 py-1 text-amber-800">
                {checklist.unverified.length} claimed
              </span>
              <span className="rounded-full bg-brand-100 px-3 py-1 text-brand-800">
                {checklist.verified.length} verified
              </span>
            </div>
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
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-100 text-brand-800">
                    <DocumentIcon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="font-semibold text-slate-900">
                      {item.label}
                    </h3>
                    <p className="mt-1 text-sm text-slate-600">
                      {item.description}
                    </p>
                  </div>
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
              href="/readiness"
              className="font-medium text-brand-700 hover:underline"
            >
              Open full readiness checklist →
            </Link>
          </div>
          <p className="text-xs text-slate-500">{checklist.disclaimer}</p>
        </section>
      ) : null}
      </div>
    </main>
  );
}
