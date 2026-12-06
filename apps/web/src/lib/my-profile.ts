import { useEffect, useState } from "react";

import { ApiError, api } from "@/lib/api";

/** The signed-in student's own profile, as the API returns it. */
export type MyProfile = {
  id: string;
  /** Short public ID, e.g. "SF3F9A2B1C" — the only ID ever shown to students. */
  short_id?: string;
  full_name: string;
  email: string;
  created_at: string;
  [key: string]: unknown;
};

let cached: Promise<MyProfile | null> | null = null;

/**
 * The caller's own profile, resolved from the session. The full profile id
 * (a UUID) is never shown to students — only the short_id ("SF" + 8
 * characters) is displayed, where the API provides it. Returns null when
 * the signed-in student has no profile yet. The result is cached per page
 * load; call invalidateMyProfile() after creating or updating the profile.
 */
export function fetchMyProfile(): Promise<MyProfile | null> {
  if (!cached) {
    cached = api
      .get<MyProfile>("/api/v1/profiles/me")
      .catch((problem: unknown) => {
        if (problem instanceof ApiError && problem.status === 404) return null;
        throw problem;
      });
    cached.catch(() => {
      cached = null;
    });
  }
  return cached;
}

/** Drop the cached profile, e.g. right after saving it. */
export function invalidateMyProfile(): void {
  cached = null;
}

export function useMyProfile() {
  const [profile, setProfile] = useState<MyProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchMyProfile()
      .then((data) => {
        if (active) setProfile(data);
      })
      .catch((problem: unknown) => {
        if (active) {
          setError(
            problem instanceof ApiError
              ? problem.message
              : "Could not load your profile.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return { profile, loading, error };
}
