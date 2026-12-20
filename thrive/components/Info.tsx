import type { ReactNode } from "react";
import { LAUNCHED, STORES } from "@/lib/site";
import { AndroidIcon, art, PhoneIcon, type ArtName } from "./icons";
import { Reveal } from "./Motion";
import { Chars, Glass } from "./ui";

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
    </section>
  );
}

const QUESTIONS: [string, ReactNode][] = [
  ["When can I download Thrive?", LAUNCHED ? <>You can <a href="/download">get it here</a>.</> : <>Thrive is coming soon to Android and iPhone. <a href="/waitlist">Join the waitlist</a> and we&apos;ll email you when it&apos;s ready.</>],
  ["Do I need a gym?", "No. Most of the 12 programs are made for a gym, and there are also plans for dumbbells only and for bodyweight only."],
  ["Do I need a smartwatch?", "No. If you have one, Thrive can read steps, sleep, and resting heart rate through Health Connect or Apple Health. You can also enter steps and sleep yourself."],
  ["How accurate are the calories?", "They are estimates, based on food composition databases and, for photos, on AI. You can check and correct each item before you add it."],
  ["What happens to my data?", <>Thrive asks for your permission before anything goes to an AI service, and you can withdraw it or delete your account in the app. See <a href="/privacy-choices">your privacy choices</a>.</>],
  ["Is this medical advice?", "No. Thrive gives general fitness and nutrition guidance. Talk to a doctor first if you have a health condition, are injured, or are pregnant."],
];

export function Faq() {
  return (
    <section className="faq" id="faq">
      <h2>Common questions.</h2>
      <div className="faq-list">
        {QUESTIONS.map(([q, a]) => <details key={q}><summary data-track="faq-open" data-track-detail={q}>{q}<i aria-hidden="true" /></summary><p>{a}</p></details>)}
      </div>
    </section>
  );
}
