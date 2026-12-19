import type { SVGProps } from "react";

const Line = (p: SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p} />
);
export const PhoneIcon = () => <Line><rect x="6.5" y="2.5" width="11" height="19" rx="2.6" /><path d="M10.5 5.6h3M12 18.4v.01" /></Line>;
export const BackIcon = () => <Line strokeWidth="2.2"><path d="m14.5 5-7 7 7 7" /></Line>;
export const CheckIcon = () => <Line strokeWidth="2.6"><path d="m5 12.5 4.5 4.5L19 7.5" /></Line>;
export const MicIcon = () => <Line><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" /></Line>;
export const UpIcon = () => <Line strokeWidth="2.2"><path d="M12 19V5M6 11l6-6 6 6" /></Line>;
export const ReplayIcon = () => <Line><path d="M4 5v5h5" /><path d="M4.6 10A8 8 0 1 1 4 13.5" /></Line>;
export const PauseIcon = () => <Line strokeWidth="2.2"><path d="M9 6v12M15 6v12" /></Line>;
export const PlayIcon = () => <Line fill="currentColor"><path d="M8 5.5v13l10.5-6.5z" /></Line>;
export const MenuIcon = () => <Line strokeWidth="2"><path d="M4 8.5h16M4 15.5h16" /></Line>;
export const CloseIcon = () => <Line strokeWidth="2"><path d="m6 6 12 12M18 6 6 18" /></Line>;
export const AndroidIcon = () => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden="true"><path d="M4 16a8 8 0 0 1 16 0v1H4zm4.2-2.6a1 1 0 1 0 0-2 1 1 0 0 0 0 2m7.6 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2" /><path d="m7.4 9.5-1.9-3M16.6 9.5l1.9-3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" /></svg>
);

export const Mark = ({ size = 32 }: { size?: number }) => (
  <svg viewBox="0 0 64 64" width={size} height={size} fill="currentColor" aria-hidden="true"><rect x="8" y="35" width="13" height="21" rx="6.5" /><rect x="25.5" y="22" width="13" height="34" rx="6.5" /><rect x="43" y="8" width="13" height="48" rx="6.5" /></svg>
);

/* Small illustrated objects. Gradient ids are shared: every copy defines the same colours. */
const Art = ({ id, stops, children }: { id: string; stops: [string, string]; children: React.ReactNode }) => (
  <svg viewBox="0 0 48 48" width="1em" height="1em" aria-hidden="true">
    <defs><linearGradient id={id} x1="0" y1="0" x2=".6" y2="1"><stop stopColor={stops[0]} /><stop offset="1" stopColor={stops[1]} /></linearGradient></defs>
    {children}
  </svg>
);
export const art = {
  dumbbell: <Art id="a-db" stops={["#6b6f7a", "#23252c"]}><g transform="rotate(-32 24 24)"><rect x="12" y="21.5" width="24" height="5" rx="2" fill="#b9bec9" /><rect x="7" y="12" width="8" height="24" rx="3" fill="url(#a-db)" /><rect x="33" y="12" width="8" height="24" rx="3" fill="url(#a-db)" /><rect x="3" y="16.5" width="5" height="15" rx="2" fill="#3a3d46" /><rect x="40" y="16.5" width="5" height="15" rx="2" fill="#3a3d46" /><rect x="8.5" y="14" width="2" height="18" rx="1" fill="#fff" opacity=".35" /></g></Art>,
  bowl: <Art id="a-bo" stops={["#e9ebf0", "#8f96a5"]}><ellipse cx="24" cy="21" rx="19" ry="7" fill="#c9ced8" /><ellipse cx="24" cy="21" rx="16" ry="5.2" fill="#f0a52b" /><path d="M14 21c3-2 6 1 9-.5s7-1.5 11 .5" stroke="#ffd47a" strokeWidth="2" strokeLinecap="round" fill="none" /><circle cx="20" cy="22.5" r="1.3" fill="#3f9b4f" /><circle cx="28.5" cy="20" r="1.3" fill="#c73a1d" /><circle cx="25" cy="23.5" r="1" fill="#3f9b4f" /><path d="M5 22c0 11 8 18 19 18s19-7 19-18c-2 4-9 6-19 6S7 26 5 22" fill="url(#a-bo)" /></Art>,
  scan: <Art id="a-sc" stops={["#ffffff", "#e6e3df"]}><rect x="7" y="9" width="34" height="30" rx="6" fill="url(#a-sc)" stroke="#cfcac5" /><path d="M13 15v18M17 15v18M22 15v18M25 15v18M30 15v18M35 15v18" stroke="#25211f" strokeWidth="2.2" /><path d="M4 24h40" stroke="#ff5a2e" strokeWidth="2.4" strokeLinecap="round" /></Art>,
  camera: <Art id="a-ca" stops={["#5d616c", "#22242b"]}><path d="M17 11h14l3 5H14z" fill="#3a3d46" /><rect x="4" y="14" width="40" height="27" rx="8" fill="url(#a-ca)" /><rect x="4" y="20" width="40" height="3" fill="#ff9270" /><circle cx="24" cy="28" r="10" fill="#e9ebf0" /><circle cx="24" cy="28" r="7.5" fill="#1b2a44" /><circle cx="21.5" cy="25.5" r="2.2" fill="#8fb4ff" /><circle cx="38" cy="18" r="1.5" fill="#ffd47a" /></Art>,
  moon: <Art id="a-mo" stops={["#ffe7a3", "#efa93a"]}><path d="M30 6a19 19 0 1 0 12 27A16 16 0 0 1 30 6" fill="url(#a-mo)" /><circle cx="17" cy="27" r="2.5" fill="#d98f26" opacity=".35" /><circle cx="24" cy="36" r="1.8" fill="#d98f26" opacity=".35" /><path d="m38 10 1.2 3 3 1.2-3 1.2-1.2 3-1.2-3-3-1.2 3-1.2z" fill="#8e93f5" /></Art>,
  heart: <Art id="a-he" stops={["#ff9c8a", "#d22f4a"]}><path d="M24 41S5 30 5 17.5C5 11 10 7 15 7c4 0 7 2 9 5 2-3 5-5 9-5 5 0 10 4 10 10.5C43 30 24 41 24 41" fill="url(#a-he)" /><path d="M8 23h9l3-6 5 12 3-6h12" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" fill="none" /></Art>,
  shoe: <Art id="a-sh" stops={["#ffa98c", "#e2532f"]}><path d="M5 17c4 2 8 1 10-4l14 11c3 2 8 2 12 4 2 1 3 3 3 6H5z" fill="url(#a-sh)" /><path d="M4 33h40c0 4-2 6-5 6H9c-3 0-5-2-5-6" fill="#fff" stroke="#ddd5d0" /><path d="m18 18 4-3M22 21l4-3M26 24l4-3" stroke="#fff" strokeWidth="2" strokeLinecap="round" /></Art>,
  spark: <Art id="a-sp" stops={["#b6b9ff", "#5a50d8"]}><path d="M21 5c2 12 5 15 17 17-12 2-15 5-17 17-2-12-5-15-17-17C16 20 19 17 21 5" fill="url(#a-sp)" /><path d="M38 30c.8 5 2 6.2 7 7-5 .8-6.2 2-7 7-.8-5-2-6.2-7-7 5-.8 6.2-2 7-7" fill="#ff9270" /></Art>,
  chart: <Art id="a-ch" stops={["#ffb59b", "#e2532f"]}><rect x="5" y="5" width="38" height="38" rx="10" fill="#fff" stroke="#e3dcd8" /><path d="M11 32l8-8 6 5 12-14v19a3 3 0 0 1-3 3H14a3 3 0 0 1-3-3z" fill="url(#a-ch)" opacity=".28" /><path d="m11 32 8-8 6 5 12-14" stroke="url(#a-ch)" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" fill="none" /><circle cx="37" cy="15" r="3.2" fill="#e2532f" /></Art>,
  scales: <Art id="a-sl" stops={["#eef0f4", "#aab1be"]}><rect x="5" y="7" width="38" height="35" rx="10" fill="url(#a-sl)" /><path d="M13 22a11.5 11.5 0 0 1 22 0z" fill="#fff" stroke="#8a92a1" /><path d="m24 21 4-6" stroke="#e2532f" strokeWidth="2.4" strokeLinecap="round" /><path d="M15 33h18" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".8" /></Art>,
  lock: <Art id="a-lo" stops={["#b6b9ff", "#5a50d8"]}><path d="M15 22v-6a9 9 0 0 1 18 0v6" stroke="#9aa1b0" strokeWidth="4.5" fill="none" /><rect x="8" y="20" width="32" height="23" rx="8" fill="url(#a-lo)" /><circle cx="24" cy="30" r="3.2" fill="#fff" /><path d="M24 31v5" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" /></Art>,
  roti: <Art id="a-ro" stops={["#f6dcaa", "#d9a860"]}><circle cx="24" cy="24" r="19" fill="url(#a-ro)" /><g fill="#a86b2c" opacity=".55"><ellipse cx="17" cy="17" rx="3.5" ry="2.5" /><ellipse cx="31" cy="20" rx="2.5" ry="3.2" /><ellipse cx="22" cy="31" rx="4" ry="2.4" /><circle cx="33" cy="31" r="1.8" /><circle cx="12.5" cy="27" r="1.6" /></g></Art>,
};
export type ArtName = keyof typeof art;
