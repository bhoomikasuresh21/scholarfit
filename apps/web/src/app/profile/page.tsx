"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

type FormState = {
  full_name: string;
  email: string;
  date_of_birth: string;
  state: string;
  district: string;
  category: string;
  gender: string;
  annual_family_income: string;
  education_level: string;
  graduation_year: string;
};

type Profile = FormState & {
  id: string;
  created_at: string;
};

const emptyForm: FormState = {
  full_name: "",
  email: "",
  date_of_birth: "",
  state: "Karnataka",
  district: "",
  category: "",
  gender: "",
  annual_family_income: "",
  education_level: "",
  graduation_year: "",
};

const fieldClass =
  "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100";
const labelClass = "block text-sm font-medium text-slate-700";

function toNumberOrNull(value: string): number | null {
  const trimmed = value.trim();
  return trimmed === "" ? null : Number(trimmed);
}

function optional(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

export default function ProfilePage() {
  const [form, setForm] = useState<FormState>(emptyForm);
  const [status, setStatus] = useState<"idle" | "saving" | "success" | "error">(
    "idle",
  );
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<Profile | null>(null);

  function update(field: keyof FormState, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function readDetail(data: unknown): string {
    if (data && typeof data === "object" && "detail" in data) {
      const detail = (data as { detail: unknown }).detail;
      if (typeof detail === "string") return detail;
      if (Array.isArray(detail)) {
        return detail
          .map((item: { loc?: unknown[]; msg?: string }) => {
            const where = Array.isArray(item.loc)
              ? item.loc.filter((part) => part !== "body").join(".")
              : "";
            return where ? `${where}: ${item.msg}` : item.msg;
          })
          .join("\n");
      }
    }
    return "Something went wrong. Please check your details and try again.";
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("saving");
    setError(null);

    const payload = {
      full_name: form.full_name.trim(),
      email: form.email.trim(),
      date_of_birth: form.date_of_birth,
      state: form.state.trim() || "Karnataka",
      district: optional(form.district),
      category: optional(form.category),
      gender: optional(form.gender),
      annual_family_income: toNumberOrNull(form.annual_family_income),
      education_level: optional(form.education_level),
      graduation_year: toNumberOrNull(form.graduation_year),
    };

    try {
      const response = await fetch("/api/v1/profiles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data: unknown = await response.json();
      if (!response.ok) {
        setError(readDetail(data));
        setStatus("error");
        return;
      }
      setSaved(data as Profile);
      setStatus("success");
    } catch {
      setError("Could not reach the server. Check that the API is running.");
      setStatus("error");
    }
  }

  async function reloadProfile() {
    if (!saved) return;
    setError(null);
    try {
      const response = await fetch(`/api/v1/profiles/${saved.id}`);
      const data: unknown = await response.json();
      if (!response.ok) {
        setError(readDetail(data));
        setStatus("error");
        return;
      }
      setSaved(data as Profile);
      setStatus("success");
    } catch {
      setError("Could not reach the server. Check that the API is running.");
      setStatus("error");
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 px-6 py-10">
      <div className="mx-auto max-w-4xl">
        <Link href="/" className="text-sm text-emerald-700 hover:underline">
          ← Back to home
        </Link>

        <div className="mt-6">
          <span className="rounded-full bg-emerald-100 px-4 py-1 text-sm font-medium text-emerald-800">
            Step 1 of the flow
          </span>
          <h1 className="mt-3 text-3xl font-bold text-slate-900">
            Student profile
          </h1>
          <p className="mt-2 max-w-2xl text-slate-600">
            Tell ScholarFit a little about yourself. These are your own claims —
            they are used to explain eligibility, not as proof of anything. We
            never ask for Aadhaar or bank details.
          </p>
        </div>

        <div className="mt-8 grid gap-8 md:grid-cols-[1fr_320px]">
          <form
            onSubmit={saveProfile}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className={labelClass} htmlFor="full_name">
                  Full name *
                </label>
                <input
                  id="full_name"
                  className={fieldClass}
                  required
                  minLength={2}
                  maxLength={200}
                  value={form.full_name}
                  onChange={(e) => update("full_name", e.target.value)}
                  placeholder="e.g. Ananya Rao"
                />
              </div>

              <div>
                <label className={labelClass} htmlFor="email">
                  Email *
                </label>
                <input
                  id="email"
                  type="email"
                  className={fieldClass}
                  required
                  value={form.email}
                  onChange={(e) => update("email", e.target.value)}
                  placeholder="you@example.com"
                />
              </div>

              <div>
                <label className={labelClass} htmlFor="date_of_birth">
                  Date of birth *
                </label>
                <input
                  id="date_of_birth"
                  type="date"
                  className={fieldClass}
                  required
                  value={form.date_of_birth}
                  onChange={(e) => update("date_of_birth", e.target.value)}
                />
              </div>

              <div>
                <label className={labelClass} htmlFor="state">
                  State
                </label>
                <input
                  id="state"
                  className={fieldClass}
                  value={form.state}
                  onChange={(e) => update("state", e.target.value)}
                />
              </div>

              <div>
                <label className={labelClass} htmlFor="district">
                  District
                </label>
                <input
                  id="district"
                  className={fieldClass}
                  value={form.district}
                  onChange={(e) => update("district", e.target.value)}
                  placeholder="e.g. Bengaluru Urban"
                />
              </div>

              <div>
                <label className={labelClass} htmlFor="category">
                  Category
                </label>
                <select
                  id="category"
                  className={fieldClass}
                  value={form.category}
                  onChange={(e) => update("category", e.target.value)}
                >
                  <option value="">Select…</option>
                  <option value="General">General</option>
                  <option value="OBC">OBC</option>
                  <option value="SC">SC</option>
                  <option value="ST">ST</option>
                  <option value="EWS">EWS</option>
                </select>
              </div>

              <div>
                <label className={labelClass} htmlFor="gender">
                  Gender
                </label>
                <select
                  id="gender"
                  className={fieldClass}
                  value={form.gender}
                  onChange={(e) => update("gender", e.target.value)}
                >
                  <option value="">Select…</option>
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label className={labelClass} htmlFor="annual_family_income">
                  Annual family income (₹)
                </label>
                <input
                  id="annual_family_income"
                  type="number"
                  min={0}
                  className={fieldClass}
                  value={form.annual_family_income}
                  onChange={(e) =>
                    update("annual_family_income", e.target.value)
                  }
                  placeholder="e.g. 250000"
                />
              </div>

              <div>
                <label className={labelClass} htmlFor="education_level">
                  Education level
                </label>
                <input
                  id="education_level"
                  className={fieldClass}
                  value={form.education_level}
                  onChange={(e) => update("education_level", e.target.value)}
                  placeholder="e.g. B.Tech 2nd year"
                />
              </div>

              <div>
                <label className={labelClass} htmlFor="graduation_year">
                  Graduation year
                </label>
                <input
                  id="graduation_year"
                  type="number"
                  min={1900}
                  max={2100}
                  className={fieldClass}
                  value={form.graduation_year}
                  onChange={(e) => update("graduation_year", e.target.value)}
                  placeholder="e.g. 2028"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={status === "saving"}
              className="mt-6 w-full rounded-lg bg-emerald-700 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
            >
              {status === "saving" ? "Saving…" : "Save profile"}
            </button>
          </form>

          <aside className="space-y-4">
            {status === "success" && saved ? (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6">
                <h2 className="text-lg font-semibold text-emerald-900">
                  Profile saved ✓
                </h2>
                <p className="mt-2 break-all text-sm text-emerald-800">
                  ID: {saved.id}
                </p>
                <p className="mt-1 text-sm text-emerald-800">
                  {saved.full_name} — {saved.email}
                </p>
                <button
                  type="button"
                  onClick={reloadProfile}
                  className="mt-4 rounded-lg border border-emerald-700 px-3 py-2 text-sm font-medium text-emerald-800 hover:bg-emerald-100"
                >
                  Load it again from the database
                </button>
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600 shadow-sm">
                <h2 className="font-semibold text-slate-900">What happens next?</h2>
                <p className="mt-2">
                  Once your profile is saved, the next step is matching it
                  against scholarship and scheme rules — with the reason shown
                  for every criterion.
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
                className="font-medium text-emerald-700 underline"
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
