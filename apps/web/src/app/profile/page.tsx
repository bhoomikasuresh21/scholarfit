"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";

import { ApiError, api } from "@/lib/api";
import { CheckIcon } from "@/components/icons";
import {
  EDUCATION_LEVEL_OPTIONS,
  ProfileForm,
  buildProfileCreatePayload,
  buildProfileUpdatePayload,
  hydrateProfileForm,
  type ProfileFormValues,
} from "@/components/ProfileForm";
import {
  invalidateMyProfile,
  useMyProfile,
  type MyProfile,
} from "@/lib/my-profile";

/** A saved value, or null when it was left blank. Blank answers are hidden. */
function text(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const trimmed = String(value).trim();
  return trimmed === "" ? null : trimmed;
}

function yesNo(value: unknown): string | null {
  if (value === true) return "Yes";
  if (value === false) return "No";
  return null;
}

function educationLevelLabel(value: unknown): string | null {
  const code = text(value);
  if (!code) return null;
  return (
    EDUCATION_LEVEL_OPTIONS.find((option) => option.value === code)?.label ??
    code
  );
}

function incomeLabel(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null;
  const amount = Number(value);
  if (Number.isNaN(amount)) return null;
  return `₹${amount.toLocaleString("en-IN")}`;
}

function marksLabel(value: unknown): string | null {
  const marks = text(value);
  return marks ? `${marks}%` : null;
}

function Row({ label, value }: { label: string; value: string | null }) {
  if (value === null) return null;
  return (
    <div className="flex flex-col gap-0.5 border-b border-slate-100 py-2.5 last:border-0 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
      <dt className="text-sm text-slate-500">{label}</dt>
      <dd className="text-sm font-medium text-slate-900 sm:text-right">
        {value}
      </dd>
    </div>
  );
}

function DetailsSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
      <dl className="mt-2">{children}</dl>
    </section>
  );
}

/**
 * Read-only view of the saved profile. Shows the short ScholarFit Student
 * ID when the API provides it — never the full profile id (UUID).
 */
function SavedProfileDetails({ profile }: { profile: MyProfile }) {
  const shortId = text(profile.short_id);
  return (
    <div className="space-y-5">
      <DetailsSection title="Your details">
        <Row label="Name" value={text(profile.full_name)} />
        {shortId ? (
          <div className="flex flex-col gap-0.5 border-b border-slate-100 py-2.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
            <dt className="text-sm text-slate-500">
              ScholarFit Student ID
            </dt>
            <dd className="rounded-md bg-brand-100 px-2 py-0.5 font-mono text-sm font-semibold tracking-wide text-brand-800 sm:text-right">
              {shortId}
            </dd>
          </div>
        ) : null}
        <Row label="Email" value={text(profile.email)} />
        <Row label="Date of birth" value={text(profile.date_of_birth)} />
        <Row label="State" value={text(profile.state)} />
        <Row label="District" value={text(profile.district)} />
      </DetailsSection>

      <DetailsSection title="Education">
        <Row
          label="Education level"
          value={educationLevelLabel(profile.education_level)}
        />
        <Row label="Course" value={text(profile.course)} />
        <Row label="Branch / specialisation" value={text(profile.branch)} />
        <Row label="Institution" value={text(profile.institution)} />
        <Row label="Academic year" value={text(profile.academic_year)} />
        <Row
          label="Graduation year"
          value={text(profile.graduation_year)}
        />
        <Row
          label="Marks in previous final exam"
          value={marksLabel(profile.marks_cgpa)}
        />
      </DetailsSection>

      <DetailsSection title="Money">
        <Row
          label="Annual family income"
          value={incomeLabel(profile.annual_family_income)}
        />
        <Row
          label="Income certificate available"
          value={yesNo(profile.income_certificate_available)}
        />
        <Row
          label="Parent / guardian occupation"
          value={text(profile.parent_guardian_occupation)}
        />
      </DetailsSection>

      <DetailsSection title="Social category">
        <Row label="Category" value={text(profile.category)} />
        <Row label="Gender" value={text(profile.gender)} />
        <Row
          label="Minority community"
          value={yesNo(profile.minority_status)}
        />
        <Row label="EWS status" value={yesNo(profile.ews_status)} />
      </DetailsSection>

      <DetailsSection title="Disability">
        <Row
          label="Person with a disability"
          value={yesNo(profile.pwd_status)}
        />
        <Row
          label="Disability category"
          value={text(profile.disability_category)}
        />
        <Row
          label="Disability percentage"
          value={
            text(profile.disability_percentage)
              ? `${text(profile.disability_percentage)}%`
              : null
          }
        />
      </DetailsSection>

      <DetailsSection title="Family">
        <Row label="Orphan" value={yesNo(profile.is_orphan)} />
        <Row
          label="Lives with a single parent"
          value={yesNo(profile.is_single_parent)}
        />
        <Row
          label="Single-parent situation"
          value={text(profile.single_parent_situation)}
        />
        <Row label="Only child" value={yesNo(profile.is_single_child)} />
        <Row
          label="Only girl child"
          value={yesNo(profile.is_only_girl_child)}
        />
        <Row label="Parent widowed" value={yesNo(profile.parent_widowed)} />
        <Row
          label="Parents divorced or separated"
          value={yesNo(profile.parent_divorced_separated)}
        />
        <Row
          label="Ex-serviceman in the family"
          value={yesNo(profile.ex_servicemen_family)}
        />
      </DetailsSection>

      <DetailsSection title="Anything else">
        <Row
          label="Parent occupation relevant to a scheme"
          value={text(profile.parent_occupation_eligibility)}
        />
        <Row
          label="Other details"
          value={text(profile.special_circumstances)}
        />
      </DetailsSection>
    </div>
  );
}

export default function ProfilePage() {
  const { profile, loading, error: loadError } = useMyProfile();
  const [saved, setSaved] = useState<MyProfile | null>(null);
  const [editing, setEditing] = useState(false);
  const [status, setStatus] = useState<"idle" | "saving" | "success" | "error">(
    "idle",
  );
  const [error, setError] = useState<string | null>(null);

  const current = saved ?? profile;
  // Show the form when there is no saved profile yet, or when the student
  // chose "Update Profile". Otherwise show the saved details.
  const showForm = editing || !current;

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
      setEditing(false);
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
          <h1 className="display-heading mt-3 text-3xl font-bold text-slate-900 sm:text-4xl">
            Student profile
          </h1>
          <p className="mt-2 max-w-2xl text-slate-600">
            Tell us a little about yourself. Only your name, email and date
            of birth are required. Everything else is optional. We never ask
            for Aadhaar, bank details or certificates.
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
          ) : showForm ? (
            <div>
              <ProfileForm
                key={current?.id ?? "new"}
                initial={current ? hydrateProfileForm(current) : null}
                submitLabel={current ? "Update profile" : "Save profile"}
                busy={status === "saving"}
                onSubmit={(values) => void saveProfile(values)}
              />
              {current ? (
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="mt-4 w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  ← Back to my saved details
                </button>
              ) : null}
            </div>
          ) : (
            <div>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xl font-semibold text-slate-900">
                  Your saved profile
                </h2>
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className="rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-800"
                >
                  Update Profile
                </button>
              </div>
              {current ? <SavedProfileDetails profile={current} /> : null}
            </div>
          )}

          <aside className="space-y-4">
            {current && !showForm ? (
              <div className="rounded-2xl border border-brand-200 bg-brand-50 p-6">
                <h2 className="flex items-center gap-2 text-lg font-semibold text-brand-900">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-700 text-white">
                    <CheckIcon className="h-4 w-4" />
                  </span>
                  Profile saved
                </h2>
                <p className="mt-2 text-sm text-brand-800">
                  Next step: check which scholarships match you.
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
              </div>
            ) : (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
                <h2 className="font-semibold">Next step</h2>
                <p className="mt-2">
                  Save your profile, then check which scholarships match you.
                </p>
              </div>
            )}

            {error ? (
              <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-800">
                <h2 className="font-semibold">Could not save</h2>
                <pre className="mt-2 whitespace-pre-wrap font-sans">{error}</pre>
              </div>
            ) : null}
          </aside>
        </div>
      </div>
    </main>
  );
}
