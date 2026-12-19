import type { Metadata } from "next";
import QRCode from "qrcode";
import { AndroidIcon, Mark, PhoneIcon } from "@/components/icons";
import { Nav } from "@/components/ui";
import { SITE_URL, STORES } from "@/lib/site";

export const metadata: Metadata = { title: "Get Thrive" };

const platforms = [
  { name: "Android", url: STORES.android, icon: <AndroidIcon /> },
  { name: "iPhone", url: STORES.ios, icon: <PhoneIcon /> },
];

export default async function Download() {
  const qr = await QRCode.toString(`${SITE_URL}/download`, { type: "svg", margin: 0 });
  const live = platforms.filter((p) => p.url);
  return (
    <>
      <Nav cta="Learn more" href="/" />
      <main className="get">
        <div className="get-card">
          <Mark size={42} />
          <h1>Get Thrive</h1>
          <p>Take the guesswork out of getting fit.</p>
          {live.length
            ? live.map((p) => <a key={p.name} className="get-main" href={p.url}>{p.icon}Download for {p.name}</a>)
            : <div className="get-main"><PhoneIcon />Coming soon to your phone</div>}
          <div className="get-or">Open on your phone</div>
          <div className="qr" role="img" aria-label="QR code for this page" dangerouslySetInnerHTML={{ __html: qr }} />
          <p className="small">Scan with your phone&apos;s camera</p>
          <div className="platforms">
            {platforms.map((p) => p.url
              ? <a key={p.name} href={p.url}>{p.icon}{p.name}</a>
              : <span key={p.name}>{p.icon}{p.name}<small>soon</small></span>)}
          </div>
        </div>
      </main>
    </>
  );
}
