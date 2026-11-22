export type ApplicationStatus =
  | "interested"
  | "preparing"
  | "applied"
  | "under_review"
  | "approved"
  | "rejected"
  | "disbursed"
  | "withdrawn";

export const APPLICATION_STATUSES: {
  value: ApplicationStatus;
  label: string;
}[] = [
  { value: "interested", label: "Interested" },
  { value: "preparing", label: "Preparing documents" },
  { value: "applied", label: "Applied" },
  { value: "under_review", label: "Under review" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "disbursed", label: "Amount disbursed" },
  { value: "withdrawn", label: "Withdrawn" },
];

export const APPLICATION_LABELS: Record<ApplicationStatus, string> =
  Object.fromEntries(
    APPLICATION_STATUSES.map((status) => [status.value, status.label]),
  ) as Record<ApplicationStatus, string>;

export const APPLICATION_STYLES: Record<ApplicationStatus, string> = {
  interested: "bg-slate-100 text-slate-700 border-slate-200",
  preparing: "bg-sky-100 text-sky-800 border-sky-200",
  applied: "bg-indigo-100 text-indigo-800 border-indigo-200",
  under_review: "bg-amber-100 text-amber-800 border-amber-200",
  approved: "bg-emerald-100 text-emerald-800 border-emerald-200",
  rejected: "bg-red-100 text-red-800 border-red-200",
  disbursed: "bg-teal-100 text-teal-800 border-teal-200",
  withdrawn: "bg-slate-100 text-slate-500 border-slate-200",
};

export type Application = {
  id: string;
  profile_id: string;
  scholarship_id: string;
  scholarship_title: string;
  scholarship_slug: string;
  official_url: string;
  verification_status: string;
  application_deadline: string | null;
  deadline_status: "open" | "due_soon" | "expired" | "unknown";
  days_remaining: number | null;
  deadline_label: string;
  status: ApplicationStatus;
  status_label: string;
  notes: string | null;
  submitted_at: string | null;
  decided_at: string | null;
  created_at: string;
  updated_at: string;
};
