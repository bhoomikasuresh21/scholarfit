import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Optional password gate for public demo links.
 *
 * Local development stays open when SCHOLARFIT_DEMO_PASSWORD is not set.
 * Set it before `npm run build`/`npm start` to require HTTP Basic Auth.
 */
function demoPasswordGate(request: NextRequest): NextResponse | null {
  const expectedPassword = process.env.SCHOLARFIT_DEMO_PASSWORD;
  if (!expectedPassword) return null;

  const expectedUser = process.env.SCHOLARFIT_DEMO_USER ?? "scholarfit";
  const header = request.headers.get("authorization") ?? "";

  if (header.startsWith("Basic ")) {
    try {
      const decoded = atob(header.slice(6));
      const separator = decoded.indexOf(":");
      const user = decoded.slice(0, separator);
      const password = decoded.slice(separator + 1);
      if (user === expectedUser && password === expectedPassword) {
        return null;
      }
    } catch {
      // Fall through to the challenge below.
    }
  }

  return new NextResponse("ScholarFit demo — password required.", {
    status: 401,
    headers: {
      "WWW-Authenticate": 'Basic realm="ScholarFit demo", charset="UTF-8"',
      "Cache-Control": "no-store",
    },
  });
}

// ScholarFit is login-first: a student who is not signed in lands on the
// login page, whatever URL they opened. Only the login page itself, the
// public information pages, and the assistant stay open — the assistant
// answers general questions and troubleshooting without sign-in, and only
// asks the student to sign in when an answer needs their profile. The
// check here is only whether a session cookie is present; the API still
// validates the session itself, so a stale or forged cookie simply leads
// back to login on the first API call (the API client redirects on 401).
// API routes are never redirected — the client handles their 401s.
const SESSION_COOKIE = "scholarfit_session";
const PROTECTED_PATHS = new Set([
  "/",
  "/profile",
  "/readiness",
  "/scholarships",
  "/compare",
  "/applications",
  "/checklists",
  "/combinations",
  "/renewals",
  "/reminders",
  "/notifications",
]);

export function proxy(request: NextRequest) {
  const demoResponse = demoPasswordGate(request);
  if (demoResponse) return demoResponse;

  const { pathname } = request.nextUrl;
  if (pathname.startsWith("/api/")) return NextResponse.next();
  const isProtected =
    PROTECTED_PATHS.has(pathname) || pathname.startsWith("/admin/");
  if (!isProtected) {
    return NextResponse.next();
  }
  if (!request.cookies.has(SESSION_COOKIE)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|favicon.svg).*)"],
};
