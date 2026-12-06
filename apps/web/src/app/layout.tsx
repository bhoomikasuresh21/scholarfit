import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

import { SessionBar } from "@/components/SessionBar";
import { SiteFooter } from "@/components/SiteFooter";
import { SparkIcon } from "@/components/icons";

export const metadata: Metadata = {
  title: {
    default: "ScholarFit — Find the scholarships you qualify for",
    template: "%s — ScholarFit",
  },
  description:
    "ScholarFit checks published government scholarship rules against your profile, explains every result, and links you to the official portal to apply. No Aadhaar, no bank details, no guesswork.",
  icons: {
    icon: "/favicon.svg",
  },
  openGraph: {
    title: "ScholarFit — Find the scholarships you qualify for",
    description:
      "Eligibility and readiness for government scholarships, decided by published rules and official sources only.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <SessionBar />
        {children}
        <SiteFooter />
        {/* Bottom space so the floating button never covers the footer. */}
        <div aria-hidden className="h-16" />
        {/* The one floating button in the app. It opens the assistant,
            which works without sign-in for general questions. */}
        <Link
          href="/assistant"
          aria-label="Ask AI"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-full bg-brand-700 px-4 py-3 text-sm font-medium text-white shadow-lg transition hover:bg-brand-800 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-2"
        >
          <SparkIcon className="h-5 w-5" />
          Ask AI
        </Link>
      </body>
    </html>
  );
}
