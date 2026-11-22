"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";

import { ApiError, api } from "@/lib/api";
import type { CombinationRule } from "@/types/combination";
import {
  DIMENSIONS,
  type ClassificationCategory,
  type Scholarship,
} from "@/types/scholarship";

const fieldClass =
  "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100";
const labelClass = "block text-xs font-semibold uppercase tracking-wide text-slate-500";

const OPERATORS = [
  "equals",
  "not_equals",
  "in",
  "not_in",
  "contains",
  "less_than",
  "less_than_or_equal",
  "greater_than",
  "greater_than_or_equal",
  "exists",
  "not_exists",
];

type RuleRow = {
  field: string;
  operator: string;
  value: string;
  required: boolean;
};

const emptyRule: RuleRow = {
  field: "",
  operator: "equals",
  value: "",
  required: true,
};

function parseValue(raw: string): unknown {
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  if (trimmed === "true") return true;
  if (trimmed === "false") return false;
  if (!Number.isNaN(Number(trimmed))) return Number(trimmed);
  if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
    try {
      return JSON.parse(trimmed) as unknown;
    } catch {
      return trimmed;
    }
  }
  return trimmed;
}

export default function AdminClassificationsPage() {
  const [categories, setCategories] = useState<ClassificationCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [dimension, setDimension] = useState("student_group");
  const [code, setCode] = useState("");
  const [label, setLabel] = useState("");
  const [description, setDescription] = useState("");

  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [officialUrl, setOfficialUrl] = useState("");
  const [sourceName, setSourceName] = useState("");
  const [sourceReference, setSourceReference] = useState("");
  const [scholarshipDescription, setScholarshipDescription] = useState("");
  const [applicationDeadline, setApplicationDeadline] = useState("");
  const [deadlineNotes, setDeadlineNotes] = useState("");
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [rules, setRules] = useState<RuleRow[]>([{ ...emptyRule }]);
  const [saving, setSaving] = useState(false);

  const [records, setRecords] = useState<Scholarship[]>([]);
  const [recordsLoading, setRecordsLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [reviewingId, setReviewingId] = useState<string | null>(null);

  const [combinationRules, setCombinationRules] = useState<CombinationRule[]>([]);
  const [comboA, setComboA] = useState("");
  const [comboB, setComboB] = useState("");
  const [comboAllowed, setComboAllowed] = useState(true);
  const [comboSource, setComboSource] = useState("");
  const [comboNotes, setComboNotes] = useState("");

  function loadCategories() {
    api
      .get<ClassificationCategory[]>("/api/v1/classifications")
      .then(setCategories)
      .catch((problem: unknown) =>
        setError(
          problem instanceof ApiError ? problem.message : "Could not load categories.",
        ),
      )
      .finally(() => setLoading(false));
  }

  function loadScholarships() {
    api
      .get<Scholarship[]>("/api/v1/admin/scholarships")
      .then(setRecords)
      .catch((problem: unknown) =>
        setError(
          problem instanceof ApiError
            ? problem.message
            : "Could not load scholarship records.",
        ),
      )
      .finally(() => setRecordsLoading(false));
  }

  function loadCombinations() {
    api
      .get<CombinationRule[]>("/api/v1/combinations")
      .then(setCombinationRules)
      .catch(() => setCombinationRules([]));
  }

  useEffect(loadCategories, []);
  useEffect(loadScholarships, []);
  useEffect(loadCombinations, []);

  async function addCombination(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    try {
      await api.post("/api/v1/admin/combinations", {
        scholarship_a_id: comboA,
        scholarship_b_id: comboB,
        allowed: comboAllowed,
        source: comboSource.trim(),
        notes: comboNotes.trim() || null,
      });
      setMessage("Published combination rule saved.");
      setComboA("");
      setComboB("");
      setComboAllowed(true);
      setComboSource("");
      setComboNotes("");
      loadCombinations();
    } catch (problem) {
      setError(
        problem instanceof ApiError
          ? problem.message
          : "Could not save combination rule.",
      );
    }
  }

  async function review(record: Scholarship, action: "verify" | "reject") {
    setError(null);
    setMessage(null);
    setReviewingId(record.id);
    try {
      await api.post(`/api/v1/admin/scholarships/${record.id}/${action}`, {
        notes: (reviewNotes[record.id] ?? "").trim() || null,
      });
      setMessage(
        action === "verify"
          ? `Verified “${record.title}”.`
          : `Rejected “${record.title}”.`,
      );
      setReviewNotes((current) => ({ ...current, [record.id]: "" }));
      loadScholarships();
    } catch (problem) {
      setError(
        problem instanceof ApiError
          ? problem.message
          : "Could not update the verification status.",
      );
    } finally {
      setReviewingId(null);
    }
  }

  async function addCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    try {
      await api.post<ClassificationCategory>("/api/v1/admin/classifications", {
        dimension,
        code: code.trim(),
        label: label.trim(),
        description: description.trim() || null,
      });
      setMessage(`Added ${dimension}/${code.trim()}.`);
      setCode("");
      setLabel("");
      setDescription("");
      loadCategories();
    } catch (problem) {
      setError(
        problem instanceof ApiError ? problem.message : "Could not add category.",
      );
    }
  }

  async function deactivate(category: ClassificationCategory) {
    setError(null);
    setMessage(null);
    try {
      await api.post(
        `/api/v1/admin/classifications/${category.id}/deactivate`,
        {},
      );
      setMessage(`Deactivated ${category.dimension}/${category.code}.`);
      loadCategories();
    } catch (problem) {
      setError(
        problem instanceof ApiError
          ? problem.message
          : "Could not deactivate category.",
      );
    }
  }

  function toggleCategory(category: ClassificationCategory) {
    const key = `${category.dimension}:${category.code}`;
    setChosen((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function updateRule(index: number, patch: Partial<RuleRow>) {
    setRules((current) =>
      current.map((rule, position) =>
        position === index ? { ...rule, ...patch } : rule,
      ),
    );
  }

  async function addScholarship(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setSaving(true);
    try {
      await api.post("/api/v1/admin/scholarships", {
        title: title.trim(),
        slug: slug.trim(),
        description: scholarshipDescription.trim() || null,
        official_url: officialUrl.trim(),
        source_name: sourceName.trim(),
        source_reference: sourceReference.trim() || null,
        application_deadline: applicationDeadline.trim() || null,
        deadline_notes: deadlineNotes.trim() || null,
        categories: [...chosen].map((key) => {
          const [dimensionKey, codeValue] = key.split(":");
          return { dimension: dimensionKey, code: codeValue };
        }),
        rules: rules
          .filter((rule) => rule.field.trim())
          .map((rule) => ({
            field: rule.field.trim(),
            operator: rule.operator,
            value: parseValue(rule.value),
            required: rule.required,
          })),
      });
      setMessage("Scholarship saved as unverified. Add verification metadata later.");
      setTitle("");
      setSlug("");
      setOfficialUrl("");
      setSourceName("");
      setSourceReference("");
      setScholarshipDescription("");
      setApplicationDeadline("");
      setDeadlineNotes("");
      setChosen(new Set());
      setRules([{ ...emptyRule }]);
      loadScholarships();
    } catch (problem) {
      setError(
        problem instanceof ApiError
          ? problem.message
          : "Could not save scholarship.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-6xl">
        <Link href="/" className="text-sm text-emerald-700 hover:underline">
          ← Back to home
        </Link>

        <header className="mt-6">
          <span className="rounded-full bg-amber-100 px-4 py-1 text-sm font-medium text-amber-800">
            Admin only — sign in with an administrator account
          </span>
          <h1 className="mt-3 text-3xl font-bold text-slate-900">
            Classifications and sourced records
          </h1>
          <p className="mt-2 max-w-3xl text-slate-600">
            Categories describe a scholarship; they never decide eligibility.
            Every scholarship needs a checkable official URL and starts as
            unverified. Admin endpoints now require an administrator session.
          </p>
        </header>

        {message ? (
          <p className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
            {message}
          </p>
        ) : null}
        {error ? (
          <p className="mt-4 whitespace-pre-wrap rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            {error}
          </p>
        ) : null}

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-semibold text-slate-900">
              Add a taxonomy category
            </h2>
            <form onSubmit={addCategory} className="mt-4 grid gap-3">
              <div>
                <label className={labelClass} htmlFor="dimension">
                  Dimension
                </label>
                <select
                  id="dimension"
                  className={fieldClass}
                  value={dimension}
                  onChange={(event) => setDimension(event.target.value)}
                >
                  {DIMENSIONS.map((item) => (
                    <option key={item.key} value={item.key}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className={labelClass} htmlFor="code">
                    Code
                  </label>
                  <input
                    id="code"
                    className={fieldClass}
                    required
                    pattern="[a-z0-9_]+"
                    value={code}
                    onChange={(event) => setCode(event.target.value)}
                    placeholder="e.g. working_students"
                  />
                </div>
                <div>
                  <label className={labelClass} htmlFor="label">
                    Label
                  </label>
                  <input
                    id="label"
                    className={fieldClass}
                    required
                    value={label}
                    onChange={(event) => setLabel(event.target.value)}
                    placeholder="e.g. Working students"
                  />
                </div>
              </div>
              <div>
                <label className={labelClass} htmlFor="description">
                  Description (optional)
                </label>
                <input
                  id="description"
                  className={fieldClass}
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                />
              </div>
              <button
                type="submit"
                className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
              >
                Add category
              </button>
            </form>

            <div className="mt-6">
              <h3 className="text-sm font-semibold text-slate-900">
                Active taxonomy ({categories.length})
              </h3>
              {loading ? (
                <p className="mt-2 text-sm text-slate-500">Loading…</p>
              ) : (
                <div className="mt-3 max-h-80 space-y-1 overflow-y-auto pr-1">
                  {categories.map((category) => (
                    <div
                      key={category.id}
                      className="flex items-center justify-between gap-2 rounded-lg px-2 py-1 text-xs hover:bg-slate-50"
                    >
                      <span className="text-slate-700">
                        <span className="text-slate-400">
                          {category.dimension}/
                        </span>
                        {category.code} — {category.label}
                      </span>
                      <button
                        type="button"
                        onClick={() => deactivate(category)}
                        className="shrink-0 text-red-600 hover:underline"
                      >
                        Deactivate
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-semibold text-slate-900">
              Add a sourced scholarship
            </h2>
            <form onSubmit={addScholarship} className="mt-4 grid gap-3">
              <div>
                <label className={labelClass} htmlFor="title">
                  Title
                </label>
                <input
                  id="title"
                  className={fieldClass}
                  required
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className={labelClass} htmlFor="slug">
                    Slug
                  </label>
                  <input
                    id="slug"
                    className={fieldClass}
                    required
                    pattern="[a-z0-9]+(-[a-z0-9]+)*"
                    value={slug}
                    onChange={(event) => setSlug(event.target.value)}
                    placeholder="karnataka-example-scheme"
                  />
                </div>
                <div>
                  <label className={labelClass} htmlFor="source_name">
                    Source name
                  </label>
                  <input
                    id="source_name"
                    className={fieldClass}
                    required
                    value={sourceName}
                    onChange={(event) => setSourceName(event.target.value)}
                    placeholder="e.g. Karnataka SSP"
                  />
                </div>
              </div>
              <div>
                <label className={labelClass} htmlFor="official_url">
                  Official URL
                </label>
                <input
                  id="official_url"
                  type="url"
                  className={fieldClass}
                  required
                  value={officialUrl}
                  onChange={(event) => setOfficialUrl(event.target.value)}
                  placeholder="https://…"
                />
              </div>
              <div>
                <label className={labelClass} htmlFor="source_reference">
                  Source reference (optional)
                </label>
                <input
                  id="source_reference"
                  className={fieldClass}
                  value={sourceReference}
                  onChange={(event) => setSourceReference(event.target.value)}
                  placeholder="Government order / notification number"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className={labelClass} htmlFor="application_deadline">
                    Application deadline (optional)
                  </label>
                  <input
                    id="application_deadline"
                    type="date"
                    className={fieldClass}
                    value={applicationDeadline}
                    onChange={(event) =>
                      setApplicationDeadline(event.target.value)
                    }
                  />
                  <p className="mt-1 text-xs text-slate-500">
                    Use only a date published on the official source. Leave
                    blank when the portal has not announced one.
                  </p>
                </div>
                <div>
                  <label className={labelClass} htmlFor="deadline_notes">
                    Deadline note (optional)
                  </label>
                  <input
                    id="deadline_notes"
                    className={fieldClass}
                    value={deadlineNotes}
                    onChange={(event) => setDeadlineNotes(event.target.value)}
                    placeholder="e.g. portal closes at 11:59 pm"
                  />
                </div>
              </div>
              <div>
                <label className={labelClass} htmlFor="scholarship_description">
                  Description (optional)
                </label>
                <textarea
                  id="scholarship_description"
                  className={`${fieldClass} min-h-20`}
                  value={scholarshipDescription}
                  onChange={(event) =>
                    setScholarshipDescription(event.target.value)
                  }
                />
              </div>

              <div>
                <span className={labelClass}>Classifications</span>
                <div className="mt-2 max-h-40 space-y-1 overflow-y-auto rounded-lg border border-slate-200 p-2">
                  {categories.map((category) => {
                    const key = `${category.dimension}:${category.code}`;
                    return (
                      <label
                        key={category.id}
                        className="flex items-center gap-2 text-xs text-slate-700"
                      >
                        <input
                          type="checkbox"
                          className="accent-emerald-700"
                          checked={chosen.has(key)}
                          onChange={() => toggleCategory(category)}
                        />
                        <span>
                          <span className="text-slate-400">
                            {category.dimension}/
                          </span>
                          {category.code}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <span className={labelClass}>Published rules</span>
                  <button
                    type="button"
                    onClick={() =>
                      setRules((current) => [...current, { ...emptyRule }])
                    }
                    className="text-xs font-medium text-emerald-700 hover:underline"
                  >
                    + Add rule
                  </button>
                </div>
                <div className="mt-2 space-y-2">
                  {rules.map((rule, index) => (
                    <div
                      key={index}
                      className="grid gap-2 rounded-lg border border-slate-200 p-2 sm:grid-cols-[1fr_1fr_1fr_auto_auto]"
                    >
                      <input
                        className="rounded border border-slate-300 px-2 py-1 text-xs"
                        value={rule.field}
                        onChange={(event) =>
                          updateRule(index, { field: event.target.value })
                        }
                        placeholder="field"
                        aria-label={`Rule ${index + 1} field`}
                      />
                      <select
                        className="rounded border border-slate-300 px-2 py-1 text-xs"
                        value={rule.operator}
                        onChange={(event) =>
                          updateRule(index, { operator: event.target.value })
                        }
                        aria-label={`Rule ${index + 1} operator`}
                      >
                        {OPERATORS.map((operator) => (
                          <option key={operator} value={operator}>
                            {operator}
                          </option>
                        ))}
                      </select>
                      <input
                        className="rounded border border-slate-300 px-2 py-1 text-xs"
                        value={rule.value}
                        onChange={(event) =>
                          updateRule(index, { value: event.target.value })
                        }
                        placeholder="value"
                        aria-label={`Rule ${index + 1} value`}
                      />
                      <label className="flex items-center gap-1 text-xs text-slate-600">
                        <input
                          type="checkbox"
                          checked={rule.required}
                          onChange={(event) =>
                            updateRule(index, {
                              required: event.target.checked,
                            })
                          }
                        />
                        req
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setRules((current) =>
                            current.length === 1
                              ? [{ ...emptyRule }]
                              : current.filter(
                                  (_, position) => position !== index,
                                ),
                          )
                        }
                        className="text-xs text-red-600 hover:underline"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
              >
                {saving ? "Saving…" : "Save scholarship"}
              </button>
            </form>
          </section>

          <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  Verification review
                </h2>
                <p className="mt-1 max-w-2xl text-sm text-slate-600">
                  Verify only after checking the official page yourself. A record
                  without a published rule cannot be verified. Rejected records
                  stay visible with the reason so the decision is reviewable.
                </p>
              </div>
              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                aria-label="Filter by verification status"
              >
                <option value="all">All statuses</option>
                <option value="unverified">Unverified</option>
                <option value="verified">Verified</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>

            {recordsLoading ? (
              <p className="mt-6 text-sm text-slate-500">Loading records…</p>
            ) : (
              <div className="mt-5 grid gap-4">
                {records
                  .filter(
                    (record) =>
                      statusFilter === "all" ||
                      record.verification_status === statusFilter,
                  )
                  .map((record) => (
                    <article
                      key={record.id}
                      className="rounded-xl border border-slate-200 p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <h3 className="font-semibold text-slate-900">
                            {record.title}
                          </h3>
                          <p className="mt-1 text-xs text-slate-500">
                            {record.source_name} · {record.rules.length} published
                            rule{record.rules.length === 1 ? "" : "s"} ·{" "}
                            {record.categories.length} categories
                          </p>
                        </div>
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold ${
                            record.verification_status === "verified"
                              ? "bg-emerald-100 text-emerald-800"
                              : record.verification_status === "rejected"
                                ? "bg-red-100 text-red-800"
                                : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {record.verification_status}
                        </span>
                      </div>

                      <a
                        href={record.official_url}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-2 inline-block text-sm text-emerald-700 hover:underline"
                      >
                        Open official source ↗
                      </a>

                      {record.verification_notes ? (
                        <p className="mt-2 text-sm text-slate-600">
                          Review note: {record.verification_notes}
                        </p>
                      ) : null}

                      <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto_auto]">
                        <input
                          value={reviewNotes[record.id] ?? ""}
                          onChange={(event) =>
                            setReviewNotes((current) => ({
                              ...current,
                              [record.id]: event.target.value,
                            }))
                          }
                          placeholder="What did you check? (optional for verify, required to reject)"
                          aria-label={`Review note for ${record.title}`}
                          className={fieldClass.replace("mt-1 ", "")}
                        />
                        <button
                          type="button"
                          disabled={
                            reviewingId === record.id || record.rules.length === 0
                          }
                          title={
                            record.rules.length === 0
                              ? "Add at least one published rule first"
                              : "Mark this record verified"
                          }
                          onClick={() => review(record, "verify")}
                          className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {reviewingId === record.id ? "Saving…" : "Mark verified"}
                        </button>
                        <button
                          type="button"
                          disabled={reviewingId === record.id}
                          onClick={() => review(record, "reject")}
                          className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                        >
                          Reject
                        </button>
                      </div>
                    </article>
                  ))}
              </div>
            )}
          </section>

          <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-slate-900">
              Published combination rules
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-slate-600">
              Record only rules you have read on an official source. The checker
              will never guess a combination when no rule exists.
            </p>
            <form onSubmit={addCombination} className="mt-4 grid gap-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className={labelClass} htmlFor="combo-a">
                    First scholarship
                  </label>
                  <select
                    id="combo-a"
                    required
                    className={fieldClass}
                    value={comboA}
                    onChange={(event) => setComboA(event.target.value)}
                  >
                    <option value="">Choose…</option>
                    {records
                      .filter((record) => record.verification_status !== "rejected")
                      .map((record) => (
                        <option key={record.id} value={record.id}>
                          {record.title}
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass} htmlFor="combo-b">
                    Second scholarship
                  </label>
                  <select
                    id="combo-b"
                    required
                    className={fieldClass}
                    value={comboB}
                    onChange={(event) => setComboB(event.target.value)}
                  >
                    <option value="">Choose…</option>
                    {records
                      .filter((record) => record.verification_status !== "rejected")
                      .map((record) => (
                        <option key={record.id} value={record.id}>
                          {record.title}
                        </option>
                      ))}
                  </select>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className={labelClass} htmlFor="combo-source">
                    Official source URL
                  </label>
                  <input
                    id="combo-source"
                    required
                    type="url"
                    className={fieldClass}
                    value={comboSource}
                    onChange={(event) => setComboSource(event.target.value)}
                    placeholder="https://….gov.in/…"
                  />
                </div>
                <div>
                  <span className={labelClass}>Rule</span>
                  <div className="mt-2 flex gap-4 text-sm text-slate-700">
                    <label className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="combo-rule"
                        checked={comboAllowed}
                        onChange={() => setComboAllowed(true)}
                      />
                      Can be combined
                    </label>
                    <label className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="combo-rule"
                        checked={!comboAllowed}
                        onChange={() => setComboAllowed(false)}
                      />
                      Cannot be combined
                    </label>
                  </div>
                </div>
              </div>
              <div>
                <label className={labelClass} htmlFor="combo-notes">
                  Note from the source (optional)
                </label>
                <input
                  id="combo-notes"
                  className={fieldClass}
                  value={comboNotes}
                  onChange={(event) => setComboNotes(event.target.value)}
                />
              </div>
              <button
                type="submit"
                className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
              >
                Save combination rule
              </button>
            </form>

            <div className="mt-6">
              <h3 className="text-sm font-semibold text-slate-900">
                Recorded rules ({combinationRules.length})
              </h3>
              <div className="mt-2 space-y-2">
                {combinationRules.map((rule) => (
                  <div
                    key={rule.id}
                    className="rounded-lg border border-slate-200 p-3 text-sm"
                  >
                    <p className="font-medium text-slate-900">
                      {rule.scholarship_a_slug} + {rule.scholarship_b_slug} —{" "}
                      {rule.allowed ? "allowed" : "not allowed"}
                    </p>
                    <a
                      href={rule.source}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 inline-block text-xs text-emerald-700 hover:underline"
                    >
                      Official source ↗
                    </a>
                  </div>
                ))}
                {combinationRules.length === 0 ? (
                  <p className="text-sm text-slate-500">No rules recorded yet.</p>
                ) : null}
              </div>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
