import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { site } from "@/content/site.config";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: {
    default: `${site.name} — ${site.tagline}`,
    template: `%s | ${site.name}`,
  },
  description: site.description,
  // The portal is members-only; only the public pages should be indexed, and
  // those set their own robots metadata.
  robots: { index: false, follow: false },
};

/**
 * §22 Mobile Optimization. `viewportFit: cover` plus the safe-area padding in
 * globals.css keeps content clear of the notch and home indicator on phones.
 */
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ba0c2f",
};

/**
 * Root layout — deliberately thin. Page chrome belongs to the route groups:
 * (auth) renders a centred card, (public) renders the marketing header and
 * footer, and (portal) renders the signed-in shell.
 */
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-dvh bg-surface text-ink">{children}</body>
    </html>
  );
}
