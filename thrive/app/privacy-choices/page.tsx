import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { Nav } from "@/components/Nav";
import { Footer } from "@/components/ui";
import { UMAMI_ID } from "@/lib/site";

export const metadata: Metadata = pageMeta("Your Privacy Choices and Data Controls", "The controls you have over your data in the Thrive app, and where to find them.", "/privacy-choices");

export default function PrivacyChoices() {
  return (
    <>
      <Nav />
      <main className="page" id="main">
        <h1>Your privacy choices</h1>
        <p>These are the controls you have in the Thrive app. The full details are in the <a href="/privacy">privacy policy</a>.</p>
        <h2>AI coach</h2>
        <p>The app asks for your permission before the coach reads your data. You can withdraw it in Progress → Account &amp; settings.</p>
        <h2>Photo and voice food logging</h2>
        <p>The app asks before the first photo or recording is sent. You can withdraw that permission in the same place.</p>
        <h2>Steps, sleep and heart rate</h2>
        <p>Thrive reads Health Connect or Apple Health only if you connect them. Disconnect at any time in your phone&apos;s settings.</p>
        {UMAMI_ID && <>
          <h2>This website</h2>
          <p>We use Umami to count visits and see which parts of this site people use. It doesn&apos;t use cookies. Most content blockers can turn it off.</p>
        </>}
        <h2>Delete your account</h2>
        <p>Go to Progress → Account &amp; settings → Delete account. This permanently erases your profile and logs.</p>
      </main>
      <Footer />
    </>
  );
}
