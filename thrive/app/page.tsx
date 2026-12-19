import { Continuity } from "@/components/Continuity";
import { Deck } from "@/components/Deck";
import { AndroidIcon, PhoneIcon } from "@/components/icons";
import { Reveal, Rotor } from "@/components/Motion";
import { Gallery, Science, WholeDay } from "@/components/Sections";
import { Chars, Footer, Glass, Nav } from "@/components/ui";
import { UseCases } from "@/components/UseCases";

export default function Home() {
  return (
    <>
      <Nav />
      <main id="top">
        <section className="hero">
          <h1><Chars lines={["Take the guesswork", "out of getting fit."]} /></h1>
          <p className="lead">Thrive connects your workouts, nutrition, sleep, and recovery to tell you exactly how to train, what to eat, and when to rest.</p>
          <div className="actions">
            <Glass href="/download"><AndroidIcon />Get it on Android</Glass>
            <Glass href="/download"><PhoneIcon />Get it on iPhone</Glass>
          </div>
          <Deck />
        </section>
        <section className="cases">
          <Reveal>
            <h2><Chars lines={["Everything you need", "to make progress."]} /></h2>
            <p className="lead" data-after>Plan your workouts. Track your meals. Understand your recovery. Know what to do next.</p>
          </Reveal>
          <UseCases />
        </section>
        <Continuity />
        <Gallery />
        <WholeDay />
        <Science />
        <section className="closing">
          <h2><span className="sr-only">Let Thrive figure out your next workout, daily calories, protein goal, next set, recovery day, and training plan</span><span aria-hidden="true">Let Thrive figure out your</span><Rotor /></h2>
          <p className="lead">Less time planning. More time making progress.</p>
          <div className="actions">
            <Glass href="/download"><AndroidIcon />Get it on Android</Glass>
            <Glass href="/download"><PhoneIcon />Get it on iPhone</Glass>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
