import type { Metadata } from "next";
import { Host_Grotesk, Newsreader } from "next/font/google";
import type { ReactNode } from "react";
import { Analytics } from "@/components/Analytics";
import { DESCRIPTION } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

const sans = Host_Grotesk({ subsets: ["latin"], variable: "--sans" });
const serif = Newsreader({ subsets: ["latin"], weight: "variable", variable: "--serif" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Thrive | AI Fitness Coach for Workouts & Nutrition", template: "%s · Thrive" },
  description: DESCRIPTION,
  applicationName: "Thrive",
  // Fixed addresses in /public: Google asks for an icon address that never changes, at 48px or a multiple of it.
  icons: { icon: [{ url: "/favicon.ico", sizes: "48x48" }, { url: "/icon-96.png", type: "image/png", sizes: "96x96" }, { url: "/icon-192.png", type: "image/png", sizes: "192x192" }, { url: "/icon.svg", type: "image/svg+xml", sizes: "any" }], apple: "/apple-icon" },
  twitter: { card: "summary_large_image" },
  openGraph: { title: "Thrive — Take the Guesswork Out of Getting Fit", description: "One AI fitness coach for your workouts, nutrition, sleep, and recovery. Know exactly what to do next.", url: SITE_URL, siteName: "Thrive", type: "website" },
};

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en-US" data-scroll-behavior="smooth" className={`${sans.variable} ${serif.variable}`}><body>{children}<Analytics /></body></html>;
}
