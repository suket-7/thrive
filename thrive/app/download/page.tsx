import type { Metadata } from "next";
import QRCode from "qrcode";
import { AndroidIcon, Mark, PhoneIcon } from "@/components/icons";
import { pageMeta } from "@/lib/seo";
import { Nav } from "@/components/Nav";
import { Footer, Glass } from "@/components/ui";
import { LAUNCHED, SITE_URL, STORES } from "@/lib/site";

/** Until the app is out, this page has nothing to download, so search engines are sent to the waitlist page instead. */
export const metadata: Metadata = { ...pageMeta("Download Thrive: AI Fitness Coach App", "Thrive, the AI fitness coach for workouts, food, sleep, and recovery, is coming soon to Android and iPhone. Join the waitlist.", "/download"), ...(!LAUNCHED && { robots: { index: false, follow: true } }) };

const platforms = [
  { name: "Android", url: STORES.android, icon: <AndroidIcon /> },
  { name: "iPhone", url: STORES.ios, icon: <PhoneIcon /> },
];

export default async function Download() {
  const qr = await QRCode.toString(`${SITE_URL}/download`, { type: "svg", margin: 0 });
  const live = platforms.filter((p) => p.url);
  return (
    <>
      <Nav cta="Learn more" href="/how-it-works" />
      <main className="get" id="main">
        <div className="get-card">
          <Mark size={56} />
          <h1>Get Thrive</h1>
          <p>Take the guesswork out of getting fit.</p>
          {live.length
            ? live.map((p) => <a key={p.name} className="get-main" href={p.url} data-track={`get-${p.name.toLowerCase()}`}>{p.icon}Download for {p.name}</a>)
            : <><p className="get-status">Coming soon to your phone</p><p>We&apos;re getting the app ready. Join the waitlist and we&apos;ll email you when you can download it.</p></>}
          {live.length > 0 && <>
            <div className="get-or">Open on your phone</div>
            <div className="qr" role="img" aria-label="QR code for this page" dangerouslySetInnerHTML={{ __html: qr }} />
            <p className="small">Scan with your phone&apos;s camera</p>
          </>}
          <div className="platforms">
            {platforms.map((p) => p.url
              ? <a key={p.name} href={p.url} data-track={`get-${p.name.toLowerCase()}`}>{p.icon}{p.name}</a>
              : <span key={p.name}>{p.icon}{p.name}<small>soon</small></span>)}
          </div>
          {!live.length && <div className="get-explore"><Glass href="/waitlist" track="join-waitlist">Join the waitlist</Glass></div>}
        </div>
      </main>
      <Footer />
    </>
  );
}
