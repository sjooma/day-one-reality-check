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

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export const metadata: Metadata = {
  title: "Day-One Reality Check",
  description:
    "An AI underwriting assistant for single-family rental investors in Fulton County, GA.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {children}
        <footer className="mx-auto w-full max-w-2xl px-4 pb-8 text-xs sm:px-6 text-zinc-500 dark:text-zinc-400">
          This product uses the HUD User Data API but is not endorsed or certified by HUD User.
        </footer>
      </body>
    </html>
  );
}
