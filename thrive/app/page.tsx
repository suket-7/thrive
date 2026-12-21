import type { Metadata } from "next";
import { Continuity } from "@/components/Continuity";
import { Deck } from "@/components/Deck";
import { JsonLd } from "@/components/JsonLd";
import { Faq, GetApp, HowItWorks } from "@/components/Info";
import { Reveal, Rotor } from "@/components/Motion";
import { Gallery, Science, WholeDay } from "@/components/Sections";
import { Nav } from "@/components/Nav";
import { Chars, Footer } from "@/components/ui";
import { LatestPosts } from "@/components/PostCard";
import { UseCases } from "@/components/UseCases";
import { WaitlistForm } from "@/components/WaitlistForm";
import { DESCRIPTION, PUBLISHER } from "@/lib/seo";
import { LAUNCHED, SITE_URL } from "@/lib/site";

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default function Home() {
  return (
    <>
      {/* The name Google may show above results. It reads this from the home page only. */}
      <JsonLd data={[
        { "@type": "Organization", ...PUBLISHER, description: DESCRIPTION },
        { "@type": "WebSite", "@id": `${SITE_URL}/#website`, name: "Thrive", alternateName: ["Move With Thrive", "MoveWithThrive", "movewiththrive.com"], url: `${SITE_URL}/`, inLanguage: "en-US", publisher: { "@id": PUBLISHER["@id"] } },
      ]} />
      <Nav />
      <main id="main">
        <section className="hero" id="top">
          <h1><Chars lines={["Take the guesswork", "out of getting fit."]} /></h1>
          <p className="lead">One AI fitness coach for your workouts, nutrition, sleep, and recovery. Know exactly how to train, what to eat, and when to rest.</p>
          <GetApp />
          <Deck />
        </section>
        <section className="cases" id="features">
          <Reveal>
            <h2><Chars lines={["Everything you need", "to make progress."]} /></h2>
            <p className="lead" data-after>Plan your workouts. Track your meals. Understand your recovery. Know what to do next.</p>
          </Reveal>
          <UseCases />
        </section>
        <Continuity />
        <HowItWorks />
        <Gallery />
        <WholeDay />
        <Science />
        <LatestPosts />
        <Faq />
        <section className="closing" id="waitlist">
          <h2><span className="sr-only">Let Thrive figure out your next workout, daily calories, protein goal, next set, recovery day, and training plan</span><span aria-hidden="true">Let Thrive figure out your</span><Rotor /></h2>
          <p className="lead">{LAUNCHED ? "Less time planning. More time making progress." : "Coming soon to Android and iPhone. Join the waitlist to be first to try it."}</p>
          {LAUNCHED ? <GetApp /> : <WaitlistForm />}
        </section>
      </main>
      <Footer />
    </>
  );
}
