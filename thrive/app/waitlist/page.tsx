import type { Metadata } from "next";
import { art, type ArtName } from "@/components/icons";
import { Nav } from "@/components/Nav";
import { Footer, Phone, Shot } from "@/components/ui";
import { WaitlistForm } from "@/components/WaitlistForm";

const description = "Thrive is coming soon to Android and iPhone. Join the waitlist and we'll email you when it's ready.";
export const metadata: Metadata = {
  title: "Join the waitlist",
  description,
  alternates: { canonical: "/waitlist" },
  openGraph: { title: "Join the Thrive waitlist", description, url: "/waitlist", siteName: "Thrive", type: "website" },
};

const POINTS: [ArtName, string][] = [
  ["camera", "Snap your meal and get its calories and protein"],
  ["moon", "See how your sleep affects your day"],
  ["spark", "Know when to push and when to rest"],
];

export default function WaitlistPage() {
  return (
    <>
      <Nav cta="See features" href="/#features" />
      <main className="wait" id="main">
        <div>
          <h1>Be first to try Thrive.</h1>
          <p className="lead">Your food, workouts, sleep, and recovery in one AI coach. Coming soon to Android and iPhone.</p>
          <WaitlistForm />
          <ul className="wait-list">
            {POINTS.map(([icon, text]) => <li key={icon}><em>{art[icon]}</em>{text}</li>)}
          </ul>
        </div>
        <Phone><Shot name="today" alt="Thrive home screen with calories, protein, recovery and steps, shown with sample data" eager /></Phone>
      </main>
      <Footer />
    </>
  );
}
