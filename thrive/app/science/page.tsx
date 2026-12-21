import type { Metadata } from "next";
import { Guide } from "@/components/Guide";
import { SiteLink } from "@/components/SiteLink";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta("The Science: How Thrive Sets Your Plan", "The formulas and rules behind Thrive's calorie targets, protein goals, weight increases, and recovery score, in plain language, with their limits.", "/science");

export default function Science() {
  return (
    <Guide name="Science" path="/science" className="method" title="The science behind your plan" lead="No black box. These are the rules Thrive uses, and where they stop being exact.">
      <section id="calories">
        <h2>Calories</h2>
        <p>Thrive estimates the energy your body uses at rest with the Mifflin-St Jeor equation, blended with the Katch-McArdle equation, which is based on lean mass. The better your body fat figure, the more the second one counts. Then it adds your daily activity and your training.</p>
        <p>To lose or gain weight, it adjusts that number to the pace you choose. The cut is never more than 25% of what you burn, and Thrive won&apos;t set one if you&apos;re pregnant or underweight.</p>
      </section>
      <section id="adaptive">
        <h2>Targets that adapt</h2>
        <p>Every formula is an average, and you may not be average. After about 10 days of full food logs and regular weigh-ins, Thrive compares what you ate with how your weight trend moved, and estimates what you really burn.</p>
        <p>It can move the first estimate by 20% at most, because a few forgotten meals would otherwise push your target too low. <SiteLink href="/blog/calorie-deficit-guide">More about calorie deficits</SiteLink></p>
      </section>
      <section id="protein">
        <h2>Protein, carbs, and fat</h2>
        <p>Protein is set from your lean mass when your body fat is known, and otherwise from your body weight, and it goes up when you&apos;re losing fat. Fat is usually about a quarter of your calories, and carbs fill the rest. <SiteLink href="/blog/how-much-protein-per-day">How much protein you need</SiteLink></p>
      </section>
      <section id="overload">
        <h2>When to add weight</h2>
        <p>Every exercise has a rep range, such as 5 to 8. Thrive uses a method called double progression:</p>
        <ul>
          <li><b>You reach the top of the range on every set.</b> Add the smallest step in weight and start again at the bottom.</li>
          <li><b>You land inside the range.</b> Keep the weight and aim for one more rep.</li>
          <li><b>You fall below the range.</b> Repeat the weight. If it happens again, lower it by 5% to 10%.</li>
        </ul>
        <p>On a day with a low recovery score, Thrive doesn&apos;t suggest more weight. <SiteLink href="/blog/progressive-overload">More about progressive overload</SiteLink></p>
      </section>
      <section id="recovery">
        <h2>The recovery score</h2>
        <p>The score runs from 0 to 100 and has four parts:</p>
        <table>
          <thead><tr><th scope="col">Part</th><th scope="col">Share</th><th scope="col">What it looks at</th></tr></thead>
          <tbody>
            <tr><td>Sleep</td><td>35%</td><td>Hours against your goal, and quality</td></tr>
            <tr><td>How you feel</td><td>35%</td><td>Soreness, energy, stress, motivation, and resting heart rate if available</td></tr>
            <tr><td>Training load</td><td>20%</td><td>Hard sets this week against your recent average</td></tr>
            <tr><td>Food</td><td>10%</td><td>Yesterday&apos;s protein and calories</td></tr>
          </tbody>
        </table>
        <p>At 80 or more, it&apos;s a good day to push. From 50 to 79, train as planned. Below 50, do less or rest.</p>
      </section>
      <section id="limits">
        <h2>What it can&apos;t do</h2>
        <p>Calorie and food figures are estimates. The recovery score is our own guide, built from the parts above. It isn&apos;t a medical test and hasn&apos;t been tested in a clinical study. Thrive gives general fitness guidance, not medical advice.</p>
      </section>
    </Guide>
  );
}
