export type ClassificationCategory = {
  id: string;
  dimension: Dimension;
  code: string;
  label: string;
  sort_order: number;
  is_active: boolean;
};

export type Dimension =
  | "education_level"
  | "scholarship_type"
  | "student_group"
  | "geographic_coverage"
  | "provider"
  | "course_field";

export const DIMENSIONS: { key: Dimension; label: string }[] = [
  { key: "education_level", label: "Education level" },
  { key: "scholarship_type", label: "Scholarship type" },
  { key: "student_group", label: "Student group" },
  { key: "geographic_coverage", label: "Geographic coverage" },
  { key: "provider", label: "Provider" },
  { key: "course_field", label: "Course / field" },
];

export type ScholarshipRule = {
  field: string;
  operator: string;
  value: unknown;
  required: boolean;
  source: string | null;
};

export type Scholarship = {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  official_url: string;
  source_name: string;
  source_reference: string | null;
  application_deadline: string | null;
  deadline_notes: string | null;
  deadline_status: "open" | "due_soon" | "expired" | "unknown";
  days_remaining: number | null;
  deadline_label: string;
  verification_status: "unverified" | "verified" | string;
  verified_at: string | null;
  verified_by: string | null;
  verification_notes: string | null;
  categories: ClassificationCategory[];
  rules: ScholarshipRule[];
  created_at: string;
};

export type EligibilityStatus =
  | "eligible"
  | "possibly_eligible"
  | "not_eligible"
  | "missing_information";

export type Criterion = {
  field: string;
  student_value: unknown;
  required_value: unknown;
  operator: string;
  required: boolean;
  result: "matched" | "not_matched" | "missing_info" | "not_applicable";
  reason: string;
};

export type MatchResult = {
  scholarship_id: string;
  slug: string;
  title: string;
  official_url: string;
  verification_status: string;
  status: EligibilityStatus;
  criteria: Criterion[];
  matched: string[];
  missing: string[];
  not_matched: string[];
  explanation: string | null;
};

export type MatchResponse = {
  profile_id: string;
  results: MatchResult[];
};

export const STATUS_LABELS: Record<EligibilityStatus, string> = {
  eligible: "Eligible",
  possibly_eligible: "Possibly eligible",
  not_eligible: "Not eligible",
  missing_information: "Missing information",
};

export const STATUS_STYLES: Record<EligibilityStatus, string> = {
  eligible: "bg-emerald-100 text-emerald-800 border-emerald-200",
  possibly_eligible: "bg-amber-100 text-amber-800 border-amber-200",
  not_eligible: "bg-red-100 text-red-800 border-red-200",
  missing_information: "bg-sky-100 text-sky-800 border-sky-200",
};
