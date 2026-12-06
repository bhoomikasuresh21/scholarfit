"use client";

import { useState, type FormEvent, type ReactNode } from "react";

/**
 * The student-details form, shared by the profile page (create / edit) and
 * the signup flow (step 2, right after the account itself). The same fields,
 * the same validation, the same payload shape — collected once, never asked
 * for again afterwards.
 */

export type ProfileFormValues = {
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

export const emptyProfileForm: ProfileFormValues = {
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

/**
 * The only education levels the eligibility rules compare against — the
 * rules use exact matches (see the scholarship seed data). A free-text
 * field here ("B.Tech 2nd year") never matched any of them, so real
 * students were wrongly marked not eligible.
 */
export const EDUCATION_LEVEL_OPTIONS = [
  { value: "pre_matric", label: "Pre-matric — Classes 1 to 10" },
  { value: "post_matric", label: "Post-matric — Class 11, 12 / PUC" },
  { value: "undergraduate", label: "Undergraduate (UG degree)" },
  { value: "diploma", label: "Diploma" },
];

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

export function asText(value: unknown): string {
  return value == null ? "" : String(value);
}

/** Full create payload for POST /profiles and for signup-with-profile. */
export function buildProfileCreatePayload(form: ProfileFormValues) {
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

/** Update payload for PATCH /profiles/me (identity fields are not editable). */
export function buildProfileUpdatePayload(form: ProfileFormValues) {
  const create = buildProfileCreatePayload(form);
  const {
    full_name: _full_name,
    email: _email,
    date_of_birth: _date_of_birth,
    ...update
  } = create;
  void _full_name;
  void _email;
  void _date_of_birth;
  return update;
}

/** Hydrate form values from a stored profile record. */
export function hydrateProfileForm(
  profile: Record<string, unknown>,
): ProfileFormValues {
  const next = { ...emptyProfileForm };
  for (const key of Object.keys(emptyProfileForm) as (keyof ProfileFormValues)[]) {
    next[key] = asText(profile[key]);
  }
  return next;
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
      <Note>{why}</Note>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

/**
 * A small, clearly visible note box for important explanatory sentences.
 * Plain grey text is easy to miss, so explanations that affect what a
 * student should do go in one of these instead.
 */
function Note({ children }: { children: ReactNode }) {
  return (
    <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900">
      {children}
    </p>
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
        <option value="">Optional</option>
        <option value="true">{yes}</option>
        <option value="false">{no}</option>
      </select>
    </div>
  );
}

export function ProfileForm({
  initial,
  submitLabel,
  busy = false,
  onSubmit,
  lockIdentity = false,
}: {
  /** Starting values; null starts from an empty form. */
  initial: ProfileFormValues | null;
  submitLabel: string;
  busy?: boolean;
  onSubmit: (values: ProfileFormValues) => void;
  /**
   * Signup step 2: name and email come from the account just created, so
   * they are shown but not editable here.
   */
  lockIdentity?: boolean;
}) {
  const [form, setForm] = useState<ProfileFormValues>(
    initial ?? emptyProfileForm,
  );

  function update(field: keyof ProfileFormValues, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  /**
   * SSLC (pre-matric) and PUC (post-matric) students have no course or
   * branch, so those fields are hidden for them — and any values left
   * over from an earlier level are cleared, so nothing stale is saved.
   */
  function updateEducationLevel(value: string) {
    const schoolLevel = value === "pre_matric" || value === "post_matric";
    setForm((current) => ({
      ...current,
      education_level: value,
      course: schoolLevel ? "" : current.course,
      branch: schoolLevel ? "" : current.branch,
    }));
  }

  const hideCourseBranch =
    form.education_level === "pre_matric" ||
    form.education_level === "post_matric";

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit(form);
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
    <form onSubmit={submit} className="space-y-5">
      <div>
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
        <Note>
          A complete profile is not the same as being eligible. More answers
          only let ScholarFit check more rules, instead of showing “missing
          information”.
        </Note>
      </div>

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
            disabled={lockIdentity}
            value={form.full_name}
            onChange={(event) => update("full_name", event.target.value)}
            placeholder="e.g. Ananya Rao"
          />
          {lockIdentity ? (
            <p className="mt-1 text-xs text-slate-500">
              From your account — change it there, not here.
            </p>
          ) : null}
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
            disabled={lockIdentity}
            value={form.email}
            onChange={(event) => update("email", event.target.value)}
            placeholder="you@example.com"
          />
          {lockIdentity ? (
            <p className="mt-1 text-xs text-slate-500">
              From your account — change it there, not here.
            </p>
          ) : null}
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
          <select
            id="education_level"
            className={fieldClass}
            value={form.education_level}
            onChange={(event) =>
              updateEducationLevel(event.target.value)
            }
          >
            <option value="">Select your education level</option>
            {EDUCATION_LEVEL_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
            {/* A profile saved before this fix may hold free text
                ("B.Tech 2nd year"). Keep it as an option so editing the
                profile does not silently clear it — the student can pick
                a coded level instead. */}
            {!EDUCATION_LEVEL_OPTIONS.some(
              (option) => option.value === form.education_level,
            ) && form.education_level !== "" ? (
              <option value={form.education_level}>
                {form.education_level} (as entered before)
              </option>
            ) : null}
          </select>
          <Note>
            Pick the level that matches your current studies. Scholarship
            rules compare this exactly.
          </Note>
        </div>
        {hideCourseBranch ? (
          <Note>
            SSLC and PUC students do not need a course or branch.
          </Note>
        ) : null}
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
        {!hideCourseBranch ? (
          <>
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
          </>
        ) : null}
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
            Marks in previous final exam (%)
          </label>
          <input
            id="marks_cgpa"
            type="number"
            min={0}
            max={100}
            step="0.01"
            className={fieldClass}
            value={form.marks_cgpa}
            onChange={(event) => update("marks_cgpa", event.target.value)}
            placeholder="e.g. 78"
          />
          {form.marks_cgpa !== "" &&
          Number.isNaN(Number(form.marks_cgpa)) ? (
            <Note>
              Previously entered “{form.marks_cgpa}” — please re-enter your
              marks as a percentage (0–100).
            </Note>
          ) : (
            <Note>
              Percentage marks only, 0–100. Some schemes need at least 50%.
            </Note>
          )}
        </div>
      </Section>

      <Section
        title="Financial"
        step="3 · Financial"
        why="Most schemes have a maximum income limit. Saying you have a certificate is only a claim here — it is not proof."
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
        why="Some schemes are only for certain categories. You can leave any answer blank."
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
        why="Optional. This helps check schemes for students with disabilities. We do not store medical documents."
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
        why="All optional. Each question is separate, because schemes treat them differently. You can leave any blank. A blank answer only means a scheme that needs that detail will show “missing information”."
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
        why="Use this space for anything else a scheme may ask about. We check scheme wording against the official source."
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
        disabled={busy}
        className="w-full rounded-lg bg-brand-700 px-4 py-3 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-60"
      >
        {busy ? "Saving…" : submitLabel}
      </button>
    </form>
  );
}
