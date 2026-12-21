import type { Metadata } from "next";
import { Guide, Row } from "@/components/Guide";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta("Features: Workouts, Food, Sleep & AI Coach", "Everything Thrive does: 12 training programs, photo and barcode food logging, sleep and recovery tracking, runs and walks, and an AI fitness coach.", "/features");

export default function Features() {
  return (
    <Guide name="Features" path="/features" title="Everything Thrive can do" lead="Training, food, sleep, and recovery in one app, so each part of your day can shape the next.">
      <Row id="workouts" tag="Workouts" title="Know what to lift on every set" shot="workout" alt="Thrive workout screen, with sample data" main>
        <p>Pick a program or build your own. Thrive remembers your last session and suggests the weight and reps for this one.</p>
        <ul><li>12 programs, from two to six days a week</li><li>95 exercises with animated guides</li><li>Plans for the gym, for dumbbells only, and for bodyweight only</li></ul>
      </Row>
      <Row id="food" tag="Food" title="Log a meal in the time it takes to say it" shot="food" alt="Thrive food screen, with sample data">
        <p>Take a photo, say what you ate, or scan a barcode. You check each item before it counts.</p>
        <ul><li>Calories, protein, carbs, and fat, plus fiber and key vitamins and minerals</li><li>Search, or add a food from its nutrition label</li><li>Targets that adjust as your logs and weight add up</li></ul>
      </Row>
      <Row id="recovery" tag="Sleep and recovery" title="See whether to push or hold back" shot="recovery" alt="Thrive recovery screen, with sample data">
        <p>One score from 0 to 100 brings together your sleep, how you feel, your training, and your food. You can see what moved it.</p>
        <ul><li>Which muscles are ready and which still need rest</li><li>Sleep average and weekly sleep debt</li><li>Sleep and resting heart rate from Health Connect or Apple Health, if you connect them</li></ul>
      </Row>
      <Row id="coach" tag="AI coach" title="Ask about your own day" shot="home" alt="Thrive home screen, with sample data">
        <p>Ask what to have for dinner to reach your protein goal, or what happens if you skip the gym. If you give your permission, the coach answers using what you&apos;ve logged.</p>
      </Row>
      <Row id="progress" tag="Progress" title="Look past the daily ups and downs" shot="progress" alt="Thrive progress screen, with sample data">
        <p>Your weight can jump from one day to the next because of water and food. Thrive shows the trend underneath.</p>
        <ul><li>Weight trend and body measurements</li><li>Runs and walks recorded with your phone&apos;s location</li><li>Steps and workout history</li></ul>
      </Row>
    </Guide>
  );
}
