import type { AuthUser } from "@/types/auth";

/** Session lookup that never redirects; the header uses it on public pages. */
export async function currentUser(): Promise<AuthUser | null> {
  try {
    const response = await fetch("/api/v1/auth/me", {
      cache: "no-store",
    });
    if (!response.ok) return null;
    return (await response.json()) as AuthUser;
  } catch {
    return null;
  }
}

export function loginHref(nextPath?: string): string {
  const target =
    nextPath ??
    (typeof window === "undefined"
      ? "/scholarships"
      : `${window.location.pathname}${window.location.search}`);
  return `/login?next=${encodeURIComponent(target)}`;
}

export function safeNextPath(value: string | null): string {
  if (value && value.startsWith("/") && !value.startsWith("//")) return value;
  return "/scholarships";
}
