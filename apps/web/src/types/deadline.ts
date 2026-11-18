export type DeadlineStatus = "open" | "due_soon" | "expired" | "unknown";

export type DeadlineEntry = {
  scholarship_id: string;
  slug: string;
  title: string;
  official_url: string;
  verification_status: string;
  eligibility_status:
    | "eligible"
    | "possibly_eligible"
    | "not_eligible"
    | "missing_information";
  deadline: string;
  days_remaining: number;
  status: DeadlineStatus;
  label: string;
};

export type DeadlineResponse = {
  profile_id: string;
  entries: DeadlineEntry[];
  disclaimer: string;
};

export const DEADLINE_LABELS: Record<DeadlineStatus, string> = {
  open: "Open",
  due_soon: "Due soon",
  expired: "Closed",
  unknown: "No deadline",
};

export const DEADLINE_STYLES: Record<DeadlineStatus, string> = {
  open: "bg-emerald-100 text-emerald-800 border-emerald-200",
  due_soon: "bg-amber-100 text-amber-900 border-amber-200",
  expired: "bg-slate-200 text-slate-700 border-slate-300",
  unknown: "bg-slate-100 text-slate-600 border-slate-200",
};

/** Parse a calendar date without letting the browser shift it a day. */
export function formatDeadline(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return value;
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
