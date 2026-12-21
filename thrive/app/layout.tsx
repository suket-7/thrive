import type { Metadata } from "next";
import { Host_Grotesk, Newsreader } from "next/font/google";
import type { ReactNode } from "react";
import { Analytics } from "@/components/Analytics";
import { JsonLd } from "@/components/JsonLd";
import { PUBLISHER } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

const sans = Host_Grotesk({ subsets: ["latin"], variable: "--sans" });
const serif = Newsreader({ subsets: ["latin"], weight: "variable", variable: "--serif" });
const description = "Get personalized workouts, track calories and protein, and understand your recovery. Thrive brings your fitness data together in one AI coach.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Thrive | AI Fitness Coach for Workouts & Nutrition", template: "%s · Thrive" },
  description,
  twitter: { card: "summary_large_image" },
  openGraph: { title: "Thrive — Take the Guesswork Out of Getting Fit", description: "One AI fitness coach for your workouts, nutrition, sleep, and recovery. Know exactly what to do next.", url: SITE_URL, siteName: "Thrive", type: "website" },
};

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en-US" data-scroll-behavior="smooth" className={`${sans.variable} ${serif.variable}`}><body><JsonLd data={[{ "@type": "Organization", ...PUBLISHER, description }, { "@type": "WebSite", name: "Thrive", alternateName: ["Move With Thrive", "movewiththrive.com"], url: SITE_URL, inLanguage: "en-US", publisher: { "@id": PUBLISHER["@id"] } }]} />{children}<Analytics /></body></html>;
}
