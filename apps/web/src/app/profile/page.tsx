"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";

import { ApiError, api } from "@/lib/api";
import { CheckIcon } from "@/components/icons";
import {
  forgetProfileId,
  rememberedProfileId,
  rememberProfileId,
} from "@/lib/profile-storage";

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
  domicile_state: string;
  course: string;
  branch: string;
  academic_year: string;
  institution: string;
  marks_cgpa: string;
  income_certificate_available: string;
  parent_guardian_occupation: string;
  minority_status: string;
  ews_status: string;
  pwd_status: string;
  disability_category: string;
  disability_percentage: string;
  is_orphan: string;
  is_single_parent: string;
  single_parent_situation: string;
  is_single_child: string;
  is_only_girl_child: string;
  parent_widowed: string;
  parent_divorced_separated: string;
  ex_servicemen_family: string;
  parent_occupation_eligibility: string;
  special_circumstances: string;
};

type SavedProfile = {
  id: string;
  full_name: string;
  email: string;
  created_at: string;
  [key: string]: unknown;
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
  domicile_state: "",
  course: "",
  branch: "",
  academic_year: "",
  institution: "",
  marks_cgpa: "",
  income_certificate_available: "",
  parent_guardian_occupation: "",
  minority_status: "",
  ews_status: "",
  pwd_status: "",
  disability_category: "",
  disability_percentage: "",
  is_orphan: "",
  is_single_parent: "",
  single_parent_situation: "",
  is_single_child: "",
  is_only_girl_child: "",
  parent_widowed: "",
  parent_divorced_separated: "",
  ex_servicemen_family: "",
  parent_occupation_eligibility: "",
  special_circumstances: "",
};

const fieldClass =
  "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100";
const labelClass = "block text-sm font-medium text-slate-700";

function toNumberOrNull(value: string): number | null {
  const trimmed = value.trim();
  return trimmed === "" ? null : Number(trimmed);
}

function toBoolOrNull(value: string): boolean | null {
  if (value === "") return null;
  return value === "true";
}

function optional(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

function asText(value: unknown): string {
  return value == null ? "" : String(value);
}

function Section({
  title,
  step,
  why,
  children,
}: {
  title: string;
  step: string;
  why: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
        <span className="text-xs font-medium uppercase tracking-wide text-brand-700">
          {step}
        </span>
      </div>
      <p className="mt-1 text-xs text-slate-500">{why}</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

function TriState({
  id,
  label,
  value,
  onChange,
  yes = "Yes",
  no = "No",
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  yes?: string;
  no?: string;
}) {
  return (
    <div>
      <label className={labelClass} htmlFor={id}>
        {label}
      </label>
      <select
        id={id}
        className={fieldClass}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">Not answered</option>
        <option value="true">{yes}</option>
        <option value="false">{no}</option>
      </select>
    </div>
  );
}

export default function ProfilePage() {
  const [form, setForm] = useState<FormState>(emptyForm);
  const [status, setStatus] = useState<"idle" | "saving" | "success" | "error">(
    "idle",
  );
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<SavedProfile | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [lookupId, setLookupId] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requested = params.get("profile")?.trim();
    const remembered = rememberedProfileId();
    const profileId = requested || remembered;

    if (!profileId) {
      setLoadingProfile(false);
      return;
    }

    let cancelled = false;

    async function loadSavedProfile() {
      try {
        const data = await api.get<SavedProfile>(
          `/api/v1/profiles/${profileId}`,
        );
        if (cancelled) return;
        setSaved(data);
        hydrate(data);
        setStatus("success");
        rememberProfileId(data.id);
      } catch (problem) {
        if (cancelled) return;
        if (problem instanceof ApiError && problem.status === 404) {
          forgetProfileId();
        } else {
          setError(
            problem instanceof ApiError
              ? problem.message
              : "Could not reach the server. Check that the API is running.",
          );
          setStatus("error");
        }
      } finally {
        if (!cancelled) setLoadingProfile(false);
      }
    }

    void loadSavedProfile();

    return () => {
      cancelled = true;
    };
  }, []);

  function update(field: keyof FormState, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function hydrate(profile: SavedProfile) {
    setForm((current) => {
      const next = { ...current };
      for (const key of Object.keys(emptyForm) as (keyof FormState)[]) {
        next[key] = asText(profile[key]);
      }
      return next;
    });
  }

  function payload() {
    return {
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
      domicile_state: optional(form.domicile_state),
      course: optional(form.course),
      branch: optional(form.branch),
      academic_year: optional(form.academic_year),
      institution: optional(form.institution),
      marks_cgpa: optional(form.marks_cgpa),
      income_certificate_available: toBoolOrNull(
        form.income_certificate_available,
      ),
      parent_guardian_occupation: optional(form.parent_guardian_occupation),
      minority_status: toBoolOrNull(form.minority_status),
      ews_status: toBoolOrNull(form.ews_status),
      pwd_status: toBoolOrNull(form.pwd_status),
      disability_category: optional(form.disability_category),
      disability_percentage: toNumberOrNull(form.disability_percentage),
      is_orphan: toBoolOrNull(form.is_orphan),
      is_single_parent: toBoolOrNull(form.is_single_parent),
      single_parent_situation: optional(form.single_parent_situation),
      is_single_child: toBoolOrNull(form.is_single_child),
      is_only_girl_child: toBoolOrNull(form.is_only_girl_child),
      parent_widowed: toBoolOrNull(form.parent_widowed),
      parent_divorced_separated: toBoolOrNull(form.parent_divorced_separated),
      ex_servicemen_family: toBoolOrNull(form.ex_servicemen_family),
      parent_occupation_eligibility: optional(
        form.parent_occupation_eligibility,
      ),
      special_circumstances: optional(form.special_circumstances),
    };
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("saving");
    setError(null);

    const body = payload();
    try {
      const data = saved
        ? await api.patch<SavedProfile>(`/api/v1/profiles/${saved.id}`, {
            state: body.state,
            district: body.district,
            category: body.category,
            gender: body.gender,
            annual_family_income: body.annual_family_income,
            education_level: body.education_level,
            graduation_year: body.graduation_year,
            domicile_state: body.domicile_state,
            course: body.course,
            branch: body.branch,
            academic_year: body.academic_year,
            institution: body.institution,
            marks_cgpa: body.marks_cgpa,
            income_certificate_available: body.income_certificate_available,
            parent_guardian_occupation: body.parent_guardian_occupation,
            minority_status: body.minority_status,
            ews_status: body.ews_status,
            pwd_status: body.pwd_status,
            disability_category: body.disability_category,
            disability_percentage: body.disability_percentage,
            is_orphan: body.is_orphan,
            is_single_parent: body.is_single_parent,
            single_parent_situation: body.single_parent_situation,
            is_single_child: body.is_single_child,
            is_only_girl_child: body.is_only_girl_child,
            parent_widowed: body.parent_widowed,
            parent_divorced_separated: body.parent_divorced_separated,
            ex_servicemen_family: body.ex_servicemen_family,
            parent_occupation_eligibility: body.parent_occupation_eligibility,
            special_circumstances: body.special_circumstances,
          })
        : await api.post<SavedProfile>("/api/v1/profiles", body);
      setSaved(data);
      hydrate(data);
      rememberProfileId(data.id);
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
    if (!saved) return;
    setError(null);
    try {
      const data = await api.get<SavedProfile>(`/api/v1/profiles/${saved.id}`);
      setSaved(data);
      hydrate(data);
      rememberProfileId(data.id);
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

  async function openProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const profileId = lookupId.trim();
    if (!profileId) return;
    setError(null);
    setStatus("saving");
    try {
      const data = await api.get<SavedProfile>(`/api/v1/profiles/${profileId}`);
      setSaved(data);
      hydrate(data);
      rememberProfileId(data.id);
      setLookupId("");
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

  function startNewProfile() {
    forgetProfileId();
    setSaved(null);
    setForm(emptyForm);
    setStatus("idle");
    setError(null);
    setLookupId("");
  }

  const answeredSections = [
    Boolean(form.full_name && form.email && form.date_of_birth && form.state),
    Boolean(form.education_level || form.course || form.institution),
    Boolean(form.annual_family_income || form.income_certificate_available),
    Boolean(form.category || form.gender || form.minority_status || form.ews_status),
    Boolean(form.pwd_status),
    Boolean(
      form.is_orphan ||
        form.is_single_parent ||
        form.is_single_child ||
        form.is_only_girl_child,
    ),
    Boolean(
      form.special_circumstances ||
        form.parent_guardian_occupation ||
        form.parent_occupation_eligibility,
    ),
  ].filter(Boolean).length;
  const progress = Math.round((answeredSections / 7) * 100);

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

          <div className="mt-5 max-w-xl">
            <div className="flex items-center justify-between text-xs font-medium text-slate-600">
              <span>Profile completeness</span>
              <span>{progress}%</span>
            </div>
            <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-brand-600 transition-all"
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Completeness is not eligibility. More answers simply let ScholarFit
              evaluate more criteria instead of saying “missing information”.
            </p>
            {loadingProfile ? (
              <p className="mt-2 text-xs font-medium text-brand-700">
                Loading your saved profile…
              </p>
            ) : null}
          </div>
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_300px]">
          <form onSubmit={saveProfile} className="space-y-5">
            <Section
              title="Basic details"
              step="1 · Basic"
              why="Used to identify your profile and your home state. Your email is never shown publicly."
            >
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
                  onChange={(event) => update("full_name", event.target.value)}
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
                  onChange={(event) => update("email", event.target.value)}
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
                  onChange={(event) =>
                    update("date_of_birth", event.target.value)
                  }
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
                  onChange={(event) => update("state", event.target.value)}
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
                  onChange={(event) => update("district", event.target.value)}
                  placeholder="e.g. Bengaluru Urban"
                />
              </div>
            </Section>

            <Section
              title="Education"
              step="2 · Education"
              why="Many schemes are limited by education level, course, and institution type."
            >
              <div>
                <label className={labelClass} htmlFor="education_level">
                  Education level
                </label>
                <input
                  id="education_level"
                  className={fieldClass}
                  value={form.education_level}
                  onChange={(event) =>
                    update("education_level", event.target.value)
                  }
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
                  onChange={(event) =>
                    update("graduation_year", event.target.value)
                  }
                  placeholder="e.g. 2028"
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="course">
                  Course
                </label>
                <input
                  id="course"
                  className={fieldClass}
                  value={form.course}
                  onChange={(event) => update("course", event.target.value)}
                  placeholder="e.g. Computer Science"
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="branch">
                  Branch / specialisation
                </label>
                <input
                  id="branch"
                  className={fieldClass}
                  value={form.branch}
                  onChange={(event) => update("branch", event.target.value)}
                  placeholder="e.g. AI & Machine Learning"
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="institution">
                  Institution
                </label>
                <input
                  id="institution"
                  className={fieldClass}
                  value={form.institution}
                  onChange={(event) => update("institution", event.target.value)}
                  placeholder="College or university name"
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="academic_year">
                  Academic year
                </label>
                <input
                  id="academic_year"
                  className={fieldClass}
                  value={form.academic_year}
                  onChange={(event) =>
                    update("academic_year", event.target.value)
                  }
                  placeholder="e.g. 2026-27"
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="marks_cgpa">
                  Marks / CGPA
                </label>
                <input
                  id="marks_cgpa"
                  className={fieldClass}
                  value={form.marks_cgpa}
                  onChange={(event) => update("marks_cgpa", event.target.value)}
                  placeholder="e.g. 8.4 CGPA or 78%"
                />
              </div>
            </Section>

            <Section
              title="Financial"
              step="3 · Financial"
              why="Most schemes publish an income ceiling. An income certificate is a claim here — it is not proof."
            >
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
                  onChange={(event) =>
                    update("annual_family_income", event.target.value)
                  }
                  placeholder="e.g. 250000"
                />
              </div>
              <TriState
                id="income_certificate_available"
                label="Do you currently have an income certificate?"
                value={form.income_certificate_available}
                onChange={(value) =>
                  update("income_certificate_available", value)
                }
              />
              <div>
                <label
                  className={labelClass}
                  htmlFor="parent_guardian_occupation"
                >
                  Parent / guardian occupation
                </label>
                <input
                  id="parent_guardian_occupation"
                  className={fieldClass}
                  value={form.parent_guardian_occupation}
                  onChange={(event) =>
                    update("parent_guardian_occupation", event.target.value)
                  }
                  placeholder="e.g. Farmer, teacher, daily wage"
                />
              </div>
            </Section>

            <Section
              title="Social category"
              step="4 · Social"
              why="Reservation and welfare schemes use published category definitions. You can leave any answer blank."
            >
              <div>
                <label className={labelClass} htmlFor="category">
                  Category
                </label>
                <select
                  id="category"
                  className={fieldClass}
                  value={form.category}
                  onChange={(event) => update("category", event.target.value)}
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
                  onChange={(event) => update("gender", event.target.value)}
                >
                  <option value="">Select…</option>
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <TriState
                id="minority_status"
                label="Do you belong to a recognised minority community?"
                value={form.minority_status}
                onChange={(value) => update("minority_status", value)}
              />
              <TriState
                id="ews_status"
                label="Do you have a valid EWS status?"
                value={form.ews_status}
                onChange={(value) => update("ews_status", value)}
              />
            </Section>

            <Section
              title="Disability"
              step="5 · Disability"
              why="Optional. Only asked so schemes with disability criteria can be checked. No medical documents are stored."
            >
              <TriState
                id="pwd_status"
                label="Do you identify as a person with a disability?"
                value={form.pwd_status}
                onChange={(value) => update("pwd_status", value)}
              />
              {form.pwd_status === "true" ? (
                <>
                  <div>
                    <label className={labelClass} htmlFor="disability_category">
                      Disability category
                    </label>
                    <input
                      id="disability_category"
                      className={fieldClass}
                      value={form.disability_category}
                      onChange={(event) =>
                        update("disability_category", event.target.value)
                      }
                      placeholder="As stated on your certificate"
                    />
                  </div>
                  <div>
                    <label
                      className={labelClass}
                      htmlFor="disability_percentage"
                    >
                      Disability percentage
                    </label>
                    <input
                      id="disability_percentage"
                      type="number"
                      min={0}
                      max={100}
                      className={fieldClass}
                      value={form.disability_percentage}
                      onChange={(event) =>
                        update("disability_percentage", event.target.value)
                      }
                      placeholder="e.g. 40"
                    />
                  </div>
                </>
              ) : null}
            </Section>

            <Section
              title="Family circumstances"
              step="6 · Family"
              why="All optional. These are separate questions on purpose: single child, only girl child, and single parent are different criteria in published schemes. Leave blank if you prefer — blank only means a scheme that requires that condition will show “missing information”."
            >
              <TriState
                id="is_orphan"
                label="Are you an orphan?"
                value={form.is_orphan}
                onChange={(value) => update("is_orphan", value)}
              />
              <TriState
                id="is_single_parent"
                label="Do you live with a single parent?"
                value={form.is_single_parent}
                onChange={(value) => update("is_single_parent", value)}
              />
              {form.is_single_parent === "true" ? (
                <div className="sm:col-span-2">
                  <label
                    className={labelClass}
                    htmlFor="single_parent_situation"
                  >
                    Single-parent situation
                  </label>
                  <select
                    id="single_parent_situation"
                    className={fieldClass}
                    value={form.single_parent_situation}
                    onChange={(event) =>
                      update("single_parent_situation", event.target.value)
                    }
                  >
                    <option value="">Select…</option>
                    <option value="parent_widowed">Parent widowed</option>
                    <option value="parent_divorced_separated">
                      Parent divorced or separated
                    </option>
                    <option value="other">Other situation</option>
                  </select>
                </div>
              ) : null}
              <TriState
                id="is_single_child"
                label="Are you the only child in your family?"
                value={form.is_single_child}
                onChange={(value) => update("is_single_child", value)}
              />
              <TriState
                id="is_only_girl_child"
                label="Are you the only girl child in your family?"
                value={form.is_only_girl_child}
                onChange={(value) => update("is_only_girl_child", value)}
              />
              <TriState
                id="parent_widowed"
                label="Is a parent widowed?"
                value={form.parent_widowed}
                onChange={(value) => update("parent_widowed", value)}
              />
              <TriState
                id="parent_divorced_separated"
                label="Are your parents divorced or separated?"
                value={form.parent_divorced_separated}
                onChange={(value) =>
                  update("parent_divorced_separated", value)
                }
              />
              <TriState
                id="ex_servicemen_family"
                label="Is anyone in your family an ex-serviceman?"
                value={form.ex_servicemen_family}
                onChange={(value) => update("ex_servicemen_family", value)}
              />
            </Section>

            <Section
              title="Additional context"
              step="7 · Additional"
              why="Free text for circumstances that published rules may mention. Scheme-specific wording is checked against the official source."
            >
              <div className="sm:col-span-2">
                <label
                  className={labelClass}
                  htmlFor="parent_occupation_eligibility"
                >
                  Parent occupation relevant to a scheme
                </label>
                <input
                  id="parent_occupation_eligibility"
                  className={fieldClass}
                  value={form.parent_occupation_eligibility}
                  onChange={(event) =>
                    update("parent_occupation_eligibility", event.target.value)
                  }
                  placeholder="e.g. Registered farmer, weaver, ex-serviceman"
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelClass} htmlFor="special_circumstances">
                  Anything else a scheme should know?
                </label>
                <textarea
                  id="special_circumstances"
                  className={`${fieldClass} min-h-24`}
                  maxLength={2000}
                  value={form.special_circumstances}
                  onChange={(event) =>
                    update("special_circumstances", event.target.value)
                  }
                  placeholder="Optional. Do not enter Aadhaar, bank, or medical record numbers."
                />
              </div>
            </Section>

            <button
              type="submit"
              disabled={status === "saving"}
              className="w-full rounded-lg bg-brand-700 px-4 py-3 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-60"
            >
              {status === "saving"
                ? "Saving…"
                : saved
                  ? "Update profile"
                  : "Save profile"}
            </button>
          </form>

          <aside className="space-y-4">
            {status === "success" && saved ? (
              <div className="rounded-2xl border border-brand-200 bg-brand-50 p-6">
                <h2 className="flex items-center gap-2 text-lg font-semibold text-brand-900">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-700 text-white">
                    <CheckIcon className="h-4 w-4" />
                  </span>
                  Profile saved
                </h2>
                <p className="mt-2 break-all text-sm text-brand-800">
                  ID: {saved.id}
                </p>
                <p className="mt-1 text-sm text-brand-800">
                  {saved.full_name} — {saved.email}
                </p>
                <Link
                  href={`/scholarships?profile=${saved.id}`}
                  className="mt-4 block rounded-lg bg-brand-700 px-4 py-2 text-center text-sm font-semibold text-white hover:bg-brand-800"
                >
                  Find my matches →
                </Link>
                <Link
                  href={`/readiness?profile=${saved.id}`}
                  className="mt-3 block rounded-lg border border-brand-700 px-4 py-2 text-center text-sm font-semibold text-brand-800 hover:bg-brand-100"
                >
                  Check my readiness →
                </Link>
                <Link
                  href={`/applications?profile=${saved.id}`}
                  className="mt-3 block rounded-lg border border-brand-700 px-4 py-2 text-center text-sm font-semibold text-brand-800 hover:bg-brand-100"
                >
                  Track my applications →
                </Link>
                <button
                  type="button"
                  onClick={reloadProfile}
                  className="mt-3 w-full rounded-lg border border-brand-700 px-3 py-2 text-sm font-medium text-brand-800 hover:bg-brand-100"
                >
                  Load it again from the database
                </button>
                <button
                  type="button"
                  onClick={startNewProfile}
                  className="mt-2 w-full rounded-lg px-3 py-2 text-xs font-medium text-brand-800 underline hover:bg-brand-100"
                >
                  Start a new profile instead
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

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-sm font-semibold text-slate-900">
                Open a saved profile
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                ScholarFit remembers your profile in this browser. On another
                device, or after clearing browser data, paste your profile ID
                here.
              </p>
              <form onSubmit={openProfile} className="mt-3">
                <label className={labelClass} htmlFor="profile_lookup">
                  Profile ID
                </label>
                <input
                  id="profile_lookup"
                  className={fieldClass}
                  value={lookupId}
                  onChange={(event) => setLookupId(event.target.value)}
                  placeholder="e.g. 3e02dbba-3b25-42bf-bba1-1029da63569c"
                  required
                />
                <button
                  type="submit"
                  disabled={status === "saving"}
                  className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-cream disabled:opacity-60"
                >
                  {status === "saving" ? "Opening…" : "Open profile"}
                </button>
              </form>
            </div>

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
