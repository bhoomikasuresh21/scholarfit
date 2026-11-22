import type { Metadata } from "next";
import "./globals.css";

import { SessionBar } from "@/components/SessionBar";
import { SiteFooter } from "@/components/SiteFooter";

export const metadata: Metadata = {
  title: "ScholarFit",
  description: "Find what you qualify for. Understand why. Get ready to apply.",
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
