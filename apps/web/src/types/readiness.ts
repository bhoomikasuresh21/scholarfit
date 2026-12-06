export type ChecklistStatus = "missing" | "claimed" | "verified";

export type ChecklistItem = {
  doc_type: string;
  label: string;
  description: string;
  required: boolean;
  claimed_available: boolean;
  verified: boolean;
  status: ChecklistStatus;
  verified_at: string | null;
  verified_by: string | null;
  notes: string | null;
};

export type DocumentChecklist = {
  profile_id: string;
  checklist: ChecklistItem[];
  missing: string[];
  unverified: string[];
  verified: string[];
  disclaimer: string;
};

export type ReadinessComponent = {
  name: string;
  score: number;
  weight: number;
  contribution: number;
};

export type ReadinessResponse = {
  profile_id: string;
  score: number;
  components: ReadinessComponent[];
  blockers: string[];
  profile_completion: number;
  information_complete: boolean;
  missing_documents: string[];
  unverified_documents: string[];
  disclaimer: string;
};

export const COMPONENT_LABELS: Record<string, string> = {
  profile_completion: "Profile completeness",
  documents: "Documents",
  deadline_awareness: "Deadline awareness",
  information_complete: "Eligibility information",
  application_prepared: "Application prepared",
};

export const STATUS_LABELS: Record<ChecklistStatus, string> = {
  // The API only ever returns these three values. "missing" means the
  // student has not answered yet — it does not mean they said they do
  // not have the document, so it must never be labelled "Do Not Have It".
  // "claimed" means the student says they have it; only a reviewer can
  // make it "verified", so a claimed document must never show Verified.
  missing: "Not Answered",
  claimed: "Have It",
  verified: "Verified",
};

export const STATUS_STYLES: Record<ChecklistStatus, string> = {
  missing: "bg-red-100 text-red-800",
  claimed: "bg-amber-100 text-amber-800",
  verified: "bg-brand-100 text-brand-800",
};
