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

export const metadata: Metadata = {
  title: "Between Us",
  description: "Two phones. One connection. Zero boredom.",
  openGraph: {
    title: "Between Us",
    description: "Two phones. One connection. Zero boredom.",
    type: "website",
  },
  twitter: {
    card: "summary",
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
