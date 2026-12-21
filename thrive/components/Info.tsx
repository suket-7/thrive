import type { ReactNode } from "react";
import { LAUNCHED, STORES } from "@/lib/site";
import { AndroidIcon, art, PhoneIcon, type ArtName } from "./icons";
import { Reveal } from "./Motion";
import { Chars, Glass, More } from "./ui";

/** The main buttons. Each store gets one when its link is set in lib/site.ts; until then, nothing promises a download. */
export function GetApp() {
  const { android, ios } = STORES;
  const soon = !android && !ios ? "Coming soon to Android and iPhone" : !android ? "Coming soon to Android" : !ios ? "Coming soon to iPhone" : "";
  return (
    <>
      <div className="actions">
        {android && <Glass href={android} track="get-android"><AndroidIcon />Get it on Android</Glass>}
        {ios && <Glass href={ios} track="get-iphone"><PhoneIcon />Get it on iPhone</Glass>}
        {!LAUNCHED && <Glass href="/#waitlist" track="join-waitlist">Join the waitlist</Glass>}
      </div>
      {soon && <p className="soon">{soon}</p>}
    </>
  );
}

const STEPS: [ArtName, string, string][] = [
  ["scales", "Answer a few questions", "Your goal, your body, your usual day, how you like to eat, and where you train. Thrive sets your targets and picks a program."],
  ["camera", "Log it your way", "Snap your meal, say it out loud, or scan a barcode. Steps and sleep can sync from your phone."],
  ["spark", "Know what to do next", "See your next set, what's left to eat, and whether today is a day to push or hold back."],
];

export function HowItWorks() {
  return (
    <section className="how" id="how">
      <Reveal>
        <h2><Chars lines={["How Thrive works."]} /></h2>
        <p className="lead" data-after>Set up once. After that, just log your day.</p>
        <ol className="facts steps">
          {STEPS.map(([icon, title, text], i) => <li key={title} data-after><div><em>{art[icon]}</em><span aria-hidden="true">{i + 1}</span></div><h3>{title}</h3><p>{text}</p></li>)}
        </ol>
      </Reveal>
      <More href="/how-it-works">See it step by step</More>
    </section>
  );
}

type Question = [question: string, answer: ReactNode];
const DOWNLOAD: Question = ["When can I download Thrive?", LAUNCHED ? <>You can <a href="/download">get it here</a>.</> : <>Thrive is coming soon to Android and iPhone. <a href="/waitlist">Join the waitlist</a> and we&apos;ll email you when it&apos;s ready.</>];
const GYM: Question = ["Do I need a gym?", "No. Most of the 12 programs are made for a gym, and there are also plans for dumbbells only and for bodyweight only."];
const WATCH: Question = ["Do I need a smartwatch?", "No. If you have one, Thrive can read steps, sleep, and resting heart rate through Health Connect or Apple Health. You can also enter steps and sleep yourself."];
const ACCURACY: Question = ["How accurate are the calories?", "They are estimates, based on food composition databases and, for photos, on AI. You can check and correct each item before you add it."];
const DATA: Question = ["What happens to my data?", <>Thrive asks for your permission before anything goes to an AI service, and you can withdraw it or delete your account in the app. See <a href="/privacy-choices">your privacy choices</a>.</>];
const MEDICAL: Question = ["Is this medical advice?", "No. Thrive gives general fitness and nutrition guidance. Talk to a doctor first if you have a health condition, are injured, or are pregnant."];

/** The FAQ page. The home page shows six of these. */
export const QUESTIONS: [topic: string, questions: Question[]][] = [
  ["Getting started", [
    DOWNLOAD,
    ["Who is Thrive for?", "Adults who want to build muscle, lose fat, or stay in shape and would like one plan for training, food, and recovery. There are programs for beginner, intermediate, and advanced lifters."],
    GYM, WATCH,
  ]],
  ["Workouts", [
    ["How does Thrive decide what I should lift?", <>It looks at your last sets. Reach the top of the rep range on every set and it suggests a little more weight. Otherwise it suggests one more rep, or repeating the weight. <a href="/science">See the full method</a>.</>],
    ["How many days a week do I need to train?", "Programs run from two to six days a week. You pick how many days you can train, and Thrive suggests a program to match."],
    ["What if I miss a workout?", "Nothing breaks. Your next workout simply waits for you."],
    ["Can I build my own workout plan?", "Yes. You can follow one of the 12 programs or put together your own plan from the 95 exercises."],
  ]],
  ["Food and calories", [
    ["How can I log food?", "Take a photo, say or type what you ate, scan a barcode, or search for a food. If a packaged food isn't found, you can add it from its nutrition label."],
    ACCURACY,
    ["Do my calorie targets change?", "Yes. They start from your body, activity, and goal. Once you've logged enough food and weigh-ins, Thrive compares the two and adjusts to what your body actually burns."],
  ]],
  ["Sleep and recovery", [
    ["What is the recovery score?", "A number from 0 to 100 made from your sleep, how you feel, your recent training, and yesterday's food. It tells you whether to push, train as planned, or take it easier."],
    ["Can I use it without tracking sleep?", "Yes. When something is missing, Thrive assumes an average value and tells you so. The more you log, the more the score reflects your day."],
  ]],
  ["Privacy and health", [DATA, MEDICAL]],
];

export const QuestionList = ({ questions }: { questions: Question[] }) => (
  <div className="faq-list">
    {questions.map(([q, a]) => <details key={q}><summary data-track="faq-open" data-track-detail={q}>{q}<i aria-hidden="true" /></summary><p>{a}</p></details>)}
  </div>
);

export function Faq() {
  return (
    <section className="faq" id="faq">
      <h2>Common questions.</h2>
      <QuestionList questions={[DOWNLOAD, GYM, WATCH, ACCURACY, DATA, MEDICAL]} />
      <More href="/faq">See all questions</More>
    </section>
  );
}
