import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Better Sheds",
  description: "Listen back to your rehearsals and comment on the moments that matter.",
  appleWebApp: { capable: true, title: "Better Sheds", statusBarStyle: "black-translucent" },
  // Private app shared by URL only: keep it out of search engines.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#05141b",
  width: "device-width",
  initialScale: 1,
  // Draw under the notch and home bar once installed; globals.css pads the body back out.
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-night-950 text-night-100">{children}</body>
    </html>
  );
}
