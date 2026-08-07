import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Oswald } from "next/font/google";
import "./globals.css";
import { site } from "@/content/site.config";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

/**
 * Display face for headings — condensed and athletic, to sit alongside the
 * logo's brush lettering. Swap this one import to change every heading;
 * globals.css maps it onto h1/h2/h3 via --font-display.
 */
const displayFace = Oswald({
  variable: "--font-display-face",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

export const metadata: Metadata = {
  // Lets the relative OG image path below resolve to an absolute URL, which is
  // what Facebook, iMessage, and Slack require in order to show a preview.
  metadataBase: new URL(site.url),
  title: {
    default: `${site.name} — ${site.tagline}`,
    template: `%s | ${site.name}`,
  },
  description: site.description,
  // The portal is members-only; only the public pages should be indexed, and
  // those set their own robots metadata.
  robots: { index: false, follow: false },
  openGraph: {
    type: "website",
    siteName: site.name,
    title: `${site.name} — ${site.tagline}`,
    description: site.description,
    url: site.url,
    images: [
      {
        url: "/brand/og-image.png",
        width: 1200,
        height: 630,
        alt: `${site.name} logo`,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${site.name} — ${site.tagline}`,
    description: site.description,
    images: ["/brand/og-image.png"],
  },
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
      className={`${geistSans.variable} ${geistMono.variable} ${displayFace.variable} h-full antialiased`}
    >
      <body className="min-h-dvh bg-surface-alt text-ink">{children}</body>
    </html>
  );
}
