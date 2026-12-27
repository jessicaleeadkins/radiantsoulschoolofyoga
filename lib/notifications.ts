// Shared helpers for the notification bell.

import type { IconName } from "@/components/Icon";

/** "just now", "5m", "3h", "2d", then a short date, like Facebook. */
export function timeAgo(iso: string, now: Date = new Date()): string {
  const seconds = Math.max(0, Math.round((now.getTime() - new Date(iso).getTime()) / 1000));
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" });
}

/** The little picture beside each notification. */
export function iconFor(kind: string): IconName {
  if (kind === "module_opened" || kind === "work_returned" || kind === "review_essay") return "book";
  if (kind === "review_hours") return "clock";
  if (kind === "coach_note" || kind === "coach_challenge") return "mic";
  if (kind === "announcement") return "pin";
  if (kind === "forum_reply" || kind === "forum_post") return "chat";
  if (kind === "message") return "mail";
  if (kind === "library_video") return "play";
  if (kind === "class_starting") return "video";
  if (kind === "ytt_interest" || kind === "ytt_invite" || kind === "invite_300") return "sparkle";
  if (kind === "membership_invite") return "heart";
  if (kind === "signup_request" || kind === "enrolment_request" || kind === "account_approved" || kind === "enrolment_approved") return "users";
  return "check";
}

/** Shown on the bell: nothing at 0, "9+" past nine. */
export function bellLabel(unread: number): string | null {
  if (unread <= 0) return null;
  return unread > 9 ? "9+" : String(unread);
}
