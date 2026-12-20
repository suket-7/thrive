export const SITE_URL = "https://movewiththrive.com";

/** The app's server. It publishes the legal pages. */
const API = "https://liftiq-api-vu89.onrender.com";

/** Saves waitlist sign-ups in Supabase. Its code is in supabase/functions/waitlist. */
export const WAITLIST_URL = "https://wfrxnxyaxplwyibvkbxu.supabase.co/functions/v1/waitlist";
/** Supabase's "anon" key. It is public and made for websites: it can't read or change the list. */
export const WAITLIST_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndmcnhueHlheHBsd3lpYnZrYnh1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc3NzU5OTksImV4cCI6MjExMzM1MTk5OX0.uQeVqxK-PG7t1AHIzYQCrVaZh3fONnVK_05c63RZvOM";

/** The "Website ID" from Umami (Settings → Websites → Edit). It is public, not a secret. While empty, nothing is tracked. */
export const UMAMI_ID: string = "06f47477-eba1-48a9-8fd9-3694c54644d4";

/** Paste the store links here when the apps are out. While empty, the site says "coming soon". */
export const STORES = { android: "", ios: "" };
/** False until there is a store link. Until then, the site's buttons lead to the waitlist. */
export const LAUNCHED = !!(STORES.android || STORES.ios);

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
