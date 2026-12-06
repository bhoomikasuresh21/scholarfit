import Link from "next/link";

import {
  ArrowRightIcon,
  CalendarIcon,
  CheckIcon,
  DocumentIcon,
  ShieldCheckIcon,
} from "@/components/icons";
import { DEADLINE_STYLES, formatDeadline } from "@/types/deadline";
import { portalNameFor, portalUrlFor } from "@/lib/portal";
import {
  STATUS_LABELS,
  STATUS_STYLES,
  type MatchResult,
  type Scholarship,
} from "@/types/scholarship";

export type SchemeCardProps = {
  scholarship: Scholarship;
  /** Match result for the current profile, when one has been checked. */
  match?: MatchResult | null;
  /** Called when the student saves this scheme to their tracker. */
  onTrack?: (scholarship: Scholarship) => void;
  /** True while this scheme is being saved to the tracker. */
  tracking?: boolean;
  /** Label shown once the scheme is tracked, e.g. "Saved" or "Already tracked". */
  trackedLabel?: string | null;
  /** Compact preview (homepage): hides the match block and tracker actions. */
  compact?: boolean;
  /**
   * Show the "Documents needed" link. False by default: documents are only
   * shown once the student has given their information and the eligibility
   * check has run.
   */
  showDocuments?: boolean;
};

function formatVerifiedAt(value: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function SchemeCard({
  scholarship,
  match,
  onTrack,
  tracking = false,
  trackedLabel,
  compact = false,
  showDocuments = false,
}: SchemeCardProps) {
  const verifiedAt = formatVerifiedAt(scholarship.verified_at);

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold leading-snug text-slate-900">
            {scholarship.title}
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Official Portal:{" "}
            <a
              href={portalUrlFor(scholarship.official_url)}
              target="_blank"
              rel="noreferrer"
              className="font-medium text-brand-700 hover:underline"
            >
              {portalNameFor(scholarship.official_url)}
            </a>
            {scholarship.official_url !==
            portalUrlFor(scholarship.official_url) ? (
              <>
                {" · "}
                <a
                  href={scholarship.official_url}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-brand-700 hover:underline"
                >
                  Guidelines
                </a>
              </>
            ) : null}
            {scholarship.source_reference
              ? ` · ${scholarship.source_reference}`
              : ""}
          </p>
        </div>
        <span
          className={
            scholarship.verification_status === "verified"
              ? "inline-flex shrink-0 items-center gap-1.5 rounded-full border border-brand-200 bg-brand-100 px-3 py-1 text-xs font-medium text-brand-800"
              : "inline-flex shrink-0 items-center gap-1.5 rounded-full border border-amber-200 bg-amber-100 px-3 py-1 text-xs font-medium text-amber-800"
          }
        >
          <ShieldCheckIcon className="h-3.5 w-3.5" />
          {scholarship.verification_status === "verified"
            ? `Verified record${verifiedAt ? ` · ${verifiedAt}` : ""}`
            : "Not verified yet"}
        </span>
      </div>

      {scholarship.application_deadline ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${DEADLINE_STYLES[scholarship.deadline_status]}`}
          >
            <CalendarIcon className="h-3.5 w-3.5" />
            {scholarship.deadline_label}
          </span>
          <span className="text-xs text-slate-500">
            Closes {formatDeadline(scholarship.application_deadline)}
            {scholarship.deadline_notes
              ? ` · ${scholarship.deadline_notes}`
              : ""}
          </span>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
            <CalendarIcon className="h-3.5 w-3.5" />
            No deadline published
          </span>
          <span className="text-xs text-slate-500">
            Confirm dates on the official portal before applying.
          </span>
        </div>
      )}

      {scholarship.description ? (
        <p className="mt-3 text-sm leading-relaxed text-slate-600">
          {scholarship.description}
        </p>
      ) : null}

      <div className="mt-3 flex flex-wrap gap-1.5">
        {scholarship.categories.map((category) => (
          <span
            key={category.id}
            className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-600"
          >
            {category.label}
          </span>
        ))}
      </div>

      {match && !compact ? (
        <div className="mt-4 rounded-xl border border-slate-200 bg-cream p-4">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full border px-3 py-1 text-xs font-semibold ${STATUS_STYLES[match.status]}`}
            >
              {STATUS_LABELS[match.status]}
            </span>
            <span className="text-xs text-slate-500">
              ScholarFit assessment — not an official decision
            </span>
          </div>
          <ul className="mt-3 space-y-1.5 text-xs text-slate-700">
            {match.criteria.slice(0, 4).map((criterion) => (
              <li
                key={`${criterion.field}-${criterion.operator}`}
                className="flex items-start gap-1.5"
              >
                <CheckIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-700" />
                <span>
                  <span className="font-medium">
                    {criterion.result.replace("_", " ")}:
                  </span>{" "}
                  {criterion.reason}
                </span>
              </li>
            ))}
          </ul>
          {match.explanation ? (
            <p className="mt-2 text-xs text-amber-800">{match.explanation}</p>
          ) : null}
        </div>
      ) : null}

      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-slate-100 pt-4 text-sm">
        <a
          href={portalUrlFor(scholarship.official_url)}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg bg-brand-700 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-brand-800"
        >
          Apply Now
          <ArrowRightIcon className="h-4 w-4" />
        </a>
        {showDocuments ? (
          <Link
            href={`/checklists?slug=${encodeURIComponent(scholarship.slug)}`}
            className="inline-flex items-center gap-1.5 font-medium text-brand-700 hover:underline"
          >
            <DocumentIcon className="h-4 w-4" />
            Documents needed
          </Link>
        ) : null}
        {!compact && onTrack ? (
          <button
            type="button"
            onClick={() => onTrack(scholarship)}
            disabled={tracking || Boolean(trackedLabel)}
            className="ml-auto rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-brand-400 hover:text-brand-800 disabled:border-brand-200 disabled:bg-brand-50 disabled:text-brand-700"
          >
            {tracking ? "Saving…" : (trackedLabel ?? "Save to tracker")}
          </button>
        ) : null}
        {!compact && trackedLabel ? (
          <Link
            href="/applications"
            className="text-xs font-medium text-brand-700 hover:underline"
          >
            Open tracker →
          </Link>
        ) : null}
      </div>
    </article>
  );
}
