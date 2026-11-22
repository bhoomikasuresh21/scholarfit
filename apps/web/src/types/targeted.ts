import type { DocumentChecklist } from "./readiness";

export type TargetedChecklist = DocumentChecklist & {
  scholarship_slug: string;
  scholarship_title: string;
  explanation: string;
};
