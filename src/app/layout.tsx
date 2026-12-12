import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const cormorantGaramond = Cormorant_Garamond({
  weight: ["300", "400", "500", "600"],
  style: ["normal", "italic"],
  subsets: ["latin"],
  variable: "--font-serif",
  display: "swap",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  weight: ["300", "400", "500", "600"],
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "Between Us",
  description: "Two phones. One connection. Zero boredom.",
  icons: {
    icon: "/illustration/between-us-hero-couple.svg",
    shortcut: "/illustration/between-us-hero-couple.svg",
  },
  openGraph: {
    title: "Between Us",
    description: "Two phones. One connection. Zero boredom.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Between Us",
    description: "Two phones. One connection. Zero boredom.",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#160305",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${cormorantGaramond.variable} ${plusJakartaSans.variable} antialiased`}
    >
      <body className="bg-editorial-crimson font-sans text-[#FFF0DC] min-h-[100dvh] overflow-x-hidden selection:bg-[#790B13] selection:text-[#FFF0DC]">
        <div
          aria-hidden="true"
          className="film-grain pointer-events-none fixed inset-0 z-50"
        />
        {children}
      </body>
    </html>
  );
}
