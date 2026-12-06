// Where a student actually applies, derived from the official source URL
// already recorded for each scheme. The recorded official_url is often a
// guideline PDF, not the application portal itself, so the portal link
// points at the real portal home:
// - scholarships.gov.in (NSP) — all NSP schemes, and AICTE Saksham/Pragati,
//   whose applications are filed on NSP.
// - ssp.karnataka.gov.in — SSP Karnataka schemes.
// Anything else falls back to the recorded URL itself. No URL is invented.
export function portalUrlFor(officialUrl: string): string {
  let host = "";
  try {
    host = new URL(officialUrl).hostname.toLowerCase();
  } catch {
    return officialUrl;
  }
  if (host.endsWith("scholarships.gov.in")) return "https://scholarships.gov.in/";
  if (host.endsWith("ssp.karnataka.gov.in")) return "https://ssp.karnataka.gov.in/";
  if (host.endsWith("aicte-india.org")) return "https://scholarships.gov.in/";
  return officialUrl;
}

export function portalNameFor(officialUrl: string): string {
  let host = "";
  try {
    host = new URL(officialUrl).hostname.toLowerCase();
  } catch {
    return "Official portal";
  }
  if (host.endsWith("scholarships.gov.in"))
    return "National Scholarship Portal (NSP)";
  if (host.endsWith("ssp.karnataka.gov.in")) return "SSP Karnataka";
  if (host.endsWith("aicte-india.org"))
    return "National Scholarship Portal (NSP)";
  return "Official portal";
}
