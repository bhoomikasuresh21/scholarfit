import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Optional password gate for public demo links.
 *
 * Local development stays open when SCHOLARFIT_DEMO_PASSWORD is not set.
 * Set it before `npm run build`/`npm start` to require HTTP Basic Auth.
 */
export function proxy(request: NextRequest) {
  const expectedPassword = process.env.SCHOLARFIT_DEMO_PASSWORD;
  if (!expectedPassword) return NextResponse.next();

  const expectedUser = process.env.SCHOLARFIT_DEMO_USER ?? "scholarfit";
  const header = request.headers.get("authorization") ?? "";

  if (header.startsWith("Basic ")) {
    try {
      const decoded = atob(header.slice(6));
      const separator = decoded.indexOf(":");
      const user = decoded.slice(0, separator);
      const password = decoded.slice(separator + 1);
      if (user === expectedUser && password === expectedPassword) {
        return NextResponse.next();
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

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
