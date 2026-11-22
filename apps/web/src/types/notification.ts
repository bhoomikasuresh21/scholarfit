export type NotificationKind =
  | "deadline_soon"
  | "deadline_expired"
  | "documents_missing";

export interface Notification {
  id: string;
  profile_id: string;
  kind: NotificationKind;
  reference: string;
  title: string;
  body: string;
  link: string | null;
  due_at: string | null;
  read_at: string | null;
  emailed_at: string | null;
  created_at: string;
}

export interface NotificationDelivery {
  id: string;
  notification_id: string;
  recipient: string;
  provider: string;
  status: "sent" | "failed" | "skipped";
  subject: string;
  message_id: string | null;
  error: string | null;
  sent_at: string | null;
  created_at: string;
}

export interface RefreshResponse {
  created: number;
  notifications: Notification[];
}

export const NOTIFICATION_LABELS: Record<NotificationKind, string> = {
  deadline_soon: "Deadline approaching",
  deadline_expired: "Deadline passed",
  documents_missing: "Documents to prepare",
};

export const NOTIFICATION_STYLES: Record<NotificationKind, string> = {
  deadline_soon: "bg-amber-50 text-amber-800 ring-amber-200",
  deadline_expired: "bg-rose-50 text-rose-800 ring-rose-200",
  documents_missing: "bg-sky-50 text-sky-800 ring-sky-200",
};
