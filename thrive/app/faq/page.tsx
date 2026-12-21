import type { Metadata } from "next";
import { Guide } from "@/components/Guide";
import { QuestionList, QUESTIONS } from "@/components/Info";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta("FAQ: Your Questions About Thrive", "Answers about the Thrive app: when it launches, whether you need a gym or a smartwatch, how calories are counted, and what happens to your data.", "/faq");

export default function FaqPage() {
  return (
    <Guide name="FAQ" path="/faq" className="faq" title="Questions and answers" lead="What people ask before they start.">
      {QUESTIONS.map(([topic, questions]) => <section key={topic}><h2>{topic}</h2><QuestionList questions={questions} /></section>)}
    </Guide>
  );
}
