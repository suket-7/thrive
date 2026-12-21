import type { Metadata } from "next";
import { Guide, Row } from "@/components/Guide";
import { SiteLink } from "@/components/SiteLink";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta("How Thrive Works: Your Day, Step by Step", "Set up once, log your day, and get a clear next step. See how Thrive goes from a few questions to your next set, meal, and rest day.", "/how-it-works");

export default function HowItWorks() {
  return (
    <Guide name="How it works" path="/how-it-works" title="From a few questions to a clear next step" lead="You set up once. After that, you log your day and Thrive works out what comes next.">
      <Row id="set-up" tag="Step 1" title="Tell Thrive about you" shot="home" alt="Thrive home screen, with sample data" main>
        <p>Answer questions about your goal, your body, your usual day, how you like to eat, and where you train.</p>
        <p>Thrive uses them to set your calories, protein, carbs, and fat, and to pick a program that fits the days you have.</p>
      </Row>
      <Row id="log" tag="Step 2" title="Log your day your way" shot="food" alt="Thrive food screen, with sample data">
        <p>Snap a meal, say it out loud, or scan a barcode. Check the result, fix anything that&apos;s off, and add it.</p>
        <p>Steps and sleep can come from your phone through Health Connect or Apple Health. You can also type them in.</p>
      </Row>
      <Row id="check-in" tag="Step 3" title="Check in before you train" shot="recovery" alt="Thrive recovery screen, with sample data">
        <p>Tell Thrive how sore, stressed, and energetic you feel. Together with your sleep, training, and food, that becomes today&apos;s recovery score.</p>
        <p>High means it&apos;s a good day to push. Low means do less, or rest.</p>
      </Row>
      <Row id="train" tag="Step 4" title="Train with the next set ready" shot="workout" alt="Thrive workout screen, with sample data">
        <p>Open your workout and the weight and reps are filled in from last time. Tick off your sets as you go.</p>
        <p>Next session, Thrive uses what you did to decide whether to add weight, add a rep, or repeat. <SiteLink href="/science">Here&apos;s how it decides</SiteLink>.</p>
      </Row>
      <Row id="adjust" tag="Every week" title="Let the plan catch up with you" shot="progress" alt="Thrive progress screen, with sample data">
        <p>As you log food and weigh in, Thrive compares what you ate with how your weight moved, and updates your calorie target.</p>
      </Row>
    </Guide>
  );
}
