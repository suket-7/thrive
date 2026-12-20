import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { Mark } from "@/components/icons";

export const alt = "Thrive: take the guesswork out of getting fit";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** The preview shown when the site is shared in a message or post. */
export default async function ShareImage() {
  const [serif, sans] = await Promise.all(["Newsreader", "HostGrotesk"].map((name) => readFile(join(process.cwd(), `assets/${name}-Regular.ttf`))));
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 80, color: "#191919", background: "linear-gradient(135deg, #ffffff 30%, #ffe1d6 75%, #dcd3f6)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 26, fontFamily: "Newsreader", fontSize: 58, letterSpacing: -1 }}><Mark size={67} /><div style={{ marginTop: 13 }}>Thrive</div></div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ fontFamily: "Newsreader", fontSize: 92, lineHeight: 1.05, letterSpacing: -4, maxWidth: 900 }}>Take the guesswork out of getting fit.</div>
        <div style={{ marginTop: 28, fontSize: 34, color: "#5b5b5b" }}>Workouts, nutrition, sleep, and recovery in one AI coach.</div>
      </div>
    </div>,
    { ...size, fonts: [{ name: "Host Grotesk", data: sans }, { name: "Newsreader", data: serif }] },
  );
}
