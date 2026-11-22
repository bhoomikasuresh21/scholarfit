export type RenewalStatus =
  | "due"
  | "in_progress"
  | "submitted"
  | "approved"
  | "closed";

export const RENEWAL_STATUSES: { value: RenewalStatus; label: string }[] = [
  { value: "due", label: "Due" },
  { value: "in_progress", label: "In progress" },
  { value: "submitted", label: "Submitted" },
  { value: "approved", label: "Approved" },
  { value: "closed", label: "Closed" },
];

export const RENEWAL_STYLES: Record<RenewalStatus, string> = {
  due: "bg-amber-100 text-amber-800 border-amber-200",
  in_progress: "bg-sky-100 text-sky-800 border-sky-200",
  submitted: "bg-indigo-100 text-indigo-800 border-indigo-200",
  approved: "bg-emerald-100 text-emerald-800 border-emerald-200",
  closed: "bg-slate-100 text-slate-600 border-slate-200",
};

export type CriterionResult =
  | "matched"
  | "not_matched"
  | "missing_info"
  | "not_applicable";

export type RenewalCriterion = {
  field: string;
  label: string;
  student_value: unknown;
  required_value: unknown;
  result: CriterionResult;
  reason: string;
  source: string | null;
};

export type Renewal = {
  id: string;
  profile_id: string;
  scholarship_id: string;
  scholarship_title: string;
  scholarship_slug: string;
  official_url: string;
  verification_status: string;
  academic_year: string;
  status: RenewalStatus;
  status_label: string;
  notes: string | null;
  criteria: RenewalCriterion[];
  suggested_documents: string[];
  document_labels: string[];
  created_at: string;
  updated_at: string;
  disclaimer: string;
};

export type RenewalListResponse = {
  profile_id: string;
  renewals: Renewal[];
  disclaimer: string;
};

export const CRITERION_STYLES: Record<CriterionResult, string> = {
  matched: "bg-emerald-100 text-emerald-800 border-emerald-200",
  not_matched: "bg-red-100 text-red-800 border-red-200",
  missing_info: "bg-amber-100 text-amber-800 border-amber-200",
  not_applicable: "bg-slate-100 text-slate-600 border-slate-200",
};

export const CRITERION_LABELS: Record<CriterionResult, string> = {
  matched: "Still met",
  not_matched: "Needs attention",
  missing_info: "Missing information",
  not_applicable: "Not applicable",
};
