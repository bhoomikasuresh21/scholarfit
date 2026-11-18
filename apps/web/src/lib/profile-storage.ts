const PROFILE_ID_KEY = "scholarfit.profile.id";

/** Remember which student profile this browser belongs to. */
export function rememberProfileId(profileId: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(PROFILE_ID_KEY, profileId);
}

/** The profile last opened or saved in this browser, if any. */
export function rememberedProfileId(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(PROFILE_ID_KEY);
}

/** Forget the remembered profile, e.g. when starting a new one. */
export function forgetProfileId(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(PROFILE_ID_KEY);
}
