import type { Metadata } from "next";
import { art, type ArtName } from "@/components/icons";
import { breadcrumb, pageMeta } from "@/lib/seo";
import { JsonLd } from "@/components/JsonLd";
import { Nav } from "@/components/Nav";
import { SiteLink } from "@/components/SiteLink";
import { Footer, Phone, Shot } from "@/components/ui";
import { WaitlistForm } from "@/components/WaitlistForm";

export const metadata: Metadata = pageMeta("Join the Thrive Waitlist: AI Fitness Coach App", "Thrive is coming soon to Android and iPhone. Join the waitlist and we'll email you when it's ready.", "/waitlist");

const POINTS: [ArtName, string][] = [
  ["camera", "Snap your meal and get its calories and protein"],
  ["moon", "See how your sleep affects your day"],
  ["spark", "Know when to push and when to rest"],
];

export default function WaitlistPage() {
  return (
    <>
      <JsonLd data={[breadcrumb(["Waitlist", "/waitlist"])]} />
      <Nav cta="See features" href="/features" />
      <main className="wait" id="main">
        <div>
          <h1>Be first to try Thrive.</h1>
          <p className="lead">Your food, workouts, sleep, and recovery in one AI coach. Coming soon to Android and iPhone.</p>
          <WaitlistForm />
          <ul className="wait-list">
            {POINTS.map(([icon, text]) => <li key={icon}><em>{art[icon]}</em>{text}</li>)}
          </ul>
        </div>
        <Phone><Shot name="home" alt="Thrive home screen with calories, protein, recovery and steps, shown with sample data" main /></Phone>
        <div className="wait-more">
          <section>
            <h2>What happens when you join</h2>
            <p>Your email goes on our list. We&apos;ll write to you when Thrive is ready to download, and we won&apos;t use your address for anything else.</p>
          </section>
          <section>
            <h2>What you&apos;ll get</h2>
            <p>One app for your training, food, sleep, and recovery. Follow one of 12 programs or build your own from 95 exercises, and log a meal from a photo. See <SiteLink href="/how-it-works">how Thrive works</SiteLink> or read <SiteLink href="/science">the science behind it</SiteLink>.</p>
          </section>
          <section>
            <h2>What to do while you wait</h2>
            <p>You can start today. Follow our <SiteLink href="/blog/beginner-strength-training-plan">strength plan for beginners</SiteLink>, find out <SiteLink href="/blog/how-much-protein-per-day">how much protein you need</SiteLink>, or try a <SiteLink href="/blog/30-minute-workouts">30-minute workout</SiteLink>.</p>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}
