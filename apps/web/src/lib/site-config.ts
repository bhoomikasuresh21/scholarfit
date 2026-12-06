/**
 * Public, non-secret site details.
 *
 * Override through NEXT_PUBLIC_* environment variables before any public
 * launch. Never put passwords, Aadhaar numbers or bank details here —
 * NEXT_PUBLIC values are visible in the browser.
 */
export const siteConfig = {
  name: process.env.NEXT_PUBLIC_SITE_NAME ?? "ScholarFit",
  institution: process.env.NEXT_PUBLIC_INSTITUTION_NAME ?? "ScholarFit",
  contactEmail:
    process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "Bhoomikasuresh573@gmail.com",
  legalNotice:
    process.env.NEXT_PUBLIC_LEGAL_NOTICE ??
    "Guidance only — always confirm eligibility and dates on the official portal.",
} as const;
