import type { Metadata } from "next";
import { breadcrumb, pageMeta } from "@/lib/seo";
import { JsonLd } from "@/components/JsonLd";
import { Nav } from "@/components/Nav";
import { Footer, Glass } from "@/components/ui";

export const metadata: Metadata = pageMeta("Why Thrive: Fitness That Fits Your Real Life", "Most fitness apps only see part of your day. Thrive looks at your food, workouts, and sleep together, then tells you what to do next.", "/manifesto");

export default function Manifesto() {
  return (
    <>
      <JsonLd data={[breadcrumb(["Why Thrive", "/manifesto"])]} />
      <Nav />
      <main className="page" id="main">
        <h1>Training should fit the life you already have</h1>
        <p>Most fitness apps only see part of your day. They count your meals in one place and your workouts in another, then plan your week as if you slept eight hours every night.</p>
        <h2>Built around your day</h2>
        <p>Thrive starts from your day. What you ate, in the portions you eat it in. What you lifted last time. How you slept. Then it answers one question: what should I do next?</p>
        <h2>No mystery numbers</h2>
        <p>We think advice should show its working. When the weight goes up, you can see why. When it&apos;s a day to hold back, you can see that too.</p>
        <h2>Your data is yours</h2>
        <p> The app asks before anything goes to an AI service, and you can delete your account from inside the app.</p>
        <div className="page-next"><Glass href="/how-it-works" track="see-how-it-works">See how it works</Glass></div>
      </main>
      <Footer />
    </>
  );
}
