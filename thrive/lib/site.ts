export const SITE_URL = "https://movewiththrive.com";

/** The app's server. It saves waitlist sign-ups and publishes the legal pages. */
const API = "https://liftiq-api-vu89.onrender.com";
export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? API;

/** Paste the store links here when the apps are out. While empty, the site says "coming soon". */
export const STORES = { android: "", ios: "" };

/** Header links, in the order the sections appear on the home page. */
export const NAV_LINKS = [
  ["Features", "/#features"],
  ["How it works", "/#how"],
  ["Science", "/#science"],
  ["FAQ", "/#faq"],
  ["Why Thrive", "/manifesto"],
] as const;

export const LEGAL = {
  privacy: `${API}/privacy`,
  terms: `${API}/terms`,
};
