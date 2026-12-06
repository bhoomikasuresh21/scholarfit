"use client";

import Link from "next/link";
import { useState } from "react";

import { ApiError, api } from "@/lib/api";
import { CheckIcon } from "@/components/icons";
import {
  ProfileForm,
  buildProfileCreatePayload,
  buildProfileUpdatePayload,
  hydrateProfileForm,
  type ProfileFormValues,
} from "@/components/ProfileForm";
import {
  fetchMyProfile,
  invalidateMyProfile,
  useMyProfile,
  type MyProfile,
} from "@/lib/my-profile";

export default function ProfilePage() {
  const { profile, loading, error: loadError } = useMyProfile();
  const [saved, setSaved] = useState<MyProfile | null>(null);
  const [status, setStatus] = useState<"idle" | "saving" | "success" | "error">(
    "idle",
  );
  const [error, setError] = useState<string | null>(null);

  const current = saved ?? profile;

  async function saveProfile(values: ProfileFormValues) {
    setStatus("saving");
    setError(null);
    try {
      const data = current
        ? await api.patch<MyProfile>(
            "/api/v1/profiles/me",
            buildProfileUpdatePayload(values),
          )
        : await api.post<MyProfile>(
            "/api/v1/profiles",
            buildProfileCreatePayload(values),
          );
      invalidateMyProfile();
      setSaved(data);
      setStatus("success");
    } catch (problem) {
      setError(
        problem instanceof ApiError
          ? problem.message
          : "Could not reach the server. Check that the API is running.",
      );
      setStatus("error");
    }
  }

  async function reloadProfile() {
    if (!current) return;
    setError(null);
    try {
      invalidateMyProfile();
      const data = await fetchMyProfile();
      if (data) {
        setSaved(data);
        setStatus("success");
      }
    } catch (problem) {
      setError(
        problem instanceof ApiError
          ? problem.message
          : "Could not reach the server. Check that the API is running.",
      );
      setStatus("error");
    }
  }

  return (
    <main className="min-h-screen bg-cream px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-5xl">
        <Link href="/" className="text-sm text-brand-700 hover:underline">
          ← Back to home
        </Link>

        <div className="mt-6">
          <span className="rounded-full bg-brand-100 px-4 py-1 text-sm font-medium text-brand-800">
            Step 1 of the flow
          </span>
          <h1 className="mt-3 text-3xl font-bold text-slate-900">
            Student profile
          </h1>
          <p className="mt-2 max-w-2xl text-slate-600">
            Tell ScholarFit a little about yourself. These are your own claims —
            they are used to explain eligibility, not as proof of anything. Only
            name, email and date of birth are required; every other question is
            optional, and we never ask for Aadhaar, bank details, or certificate
            files.
          </p>

          {loading ? (
            <p className="mt-2 text-xs font-medium text-brand-700">
              Loading your saved profile…
            </p>
          ) : null}
          {loadError ? (
            <p className="mt-2 text-xs font-medium text-red-700">{loadError}</p>
          ) : null}
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_300px]">
          {loading ? (
            <p className="text-sm text-slate-500">Loading…</p>
          ) : (
            <ProfileForm
              key={current?.id ?? "new"}
              initial={current ? hydrateProfileForm(current) : null}
              submitLabel={current ? "Update profile" : "Save profile"}
              busy={status === "saving"}
              onSubmit={(values) => void saveProfile(values)}
            />
          )}

          <aside className="space-y-4">
            {status === "success" && current ? (
              <div className="rounded-2xl border border-brand-200 bg-brand-50 p-6">
                <h2 className="flex items-center gap-2 text-lg font-semibold text-brand-900">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-700 text-white">
                    <CheckIcon className="h-4 w-4" />
                  </span>
                  Profile saved
                </h2>
                <p className="mt-1 text-sm text-brand-800">
                  {current.full_name} — {current.email}
                </p>
                <Link
                  href="/scholarships"
                  className="mt-4 block rounded-lg bg-brand-700 px-4 py-2 text-center text-sm font-semibold text-white hover:bg-brand-800"
                >
                  Find my matches →
                </Link>
                <Link
                  href="/readiness"
                  className="mt-3 block rounded-lg border border-brand-700 px-4 py-2 text-center text-sm font-semibold text-brand-800 hover:bg-brand-100"
                >
                  Check my readiness →
                </Link>
                <Link
                  href="/applications"
                  className="mt-3 block rounded-lg border border-brand-700 px-4 py-2 text-center text-sm font-semibold text-brand-800 hover:bg-brand-100"
                >
                  Track my applications →
                </Link>
                <button
                  type="button"
                  onClick={() => void reloadProfile()}
                  className="mt-3 w-full rounded-lg border border-brand-700 px-3 py-2 text-sm font-medium text-brand-800 hover:bg-brand-100"
                >
                  Load it again from the database
                </button>
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600 shadow-sm">
                <h2 className="font-semibold text-slate-900">What happens next?</h2>
                <p className="mt-2">
                  Once your profile is saved, ScholarFit checks every published
                  rule and shows the reason for each result. A saved profile is
                  not an application and does not guarantee eligibility.
                </p>
              </div>
            )}

            {error ? (
              <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-800">
                <h2 className="font-semibold">Could not save</h2>
                <pre className="mt-2 whitespace-pre-wrap font-sans">{error}</pre>
              </div>
            ) : null}

            <div className="rounded-2xl border border-slate-200 bg-white p-6 text-xs text-slate-500 shadow-sm">
              Developer check:{" "}
              <a
                href="/api/v1/health/db"
                className="font-medium text-brand-700 underline"
              >
                database health
              </a>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
