import type { Metadata } from "next";
import "./globals.css";

import { SessionBar } from "@/components/SessionBar";
import { SiteFooter } from "@/components/SiteFooter";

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
      </body>
    </html>
  );
}
