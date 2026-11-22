export type CombinationStatus = "allowed" | "not_allowed" | "unknown";

export interface CombinationRule {
  id: string;
  scholarship_a_id: string;
  scholarship_b_id: string;
  scholarship_a_slug: string;
  scholarship_b_slug: string;
  allowed: boolean;
  notes: string | null;
  source: string;
  created_at: string;
}

export interface PairCheck {
  scholarship_a_id: string;
  scholarship_b_id: string;
  scholarship_a_slug: string;
  scholarship_b_slug: string;
  scholarship_a_title: string;
  scholarship_b_title: string;
  a_status: string;
  b_status: string;
  combination_status: CombinationStatus;
  allowed: boolean | null;
  source: string | null;
  notes: string | null;
  explanation: string;
}

export interface CombinationCheckResponse {
  profile_id: string;
  results: PairCheck[];
  disclaimer: string;
}

export const COMBINATION_LABELS: Record<CombinationStatus, string> = {
  allowed: "Allowed",
  not_allowed: "Not allowed",
  unknown: "No published rule",
};

export const COMBINATION_STYLES: Record<CombinationStatus, string> = {
  allowed: "bg-emerald-100 text-emerald-800",
  not_allowed: "bg-rose-100 text-rose-800",
  unknown: "bg-slate-200 text-slate-700",
};
