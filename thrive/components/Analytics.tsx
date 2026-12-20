"use client";
import Script from "next/script";
import { useEffect } from "react";
import { SITE_URL, UMAMI_ID } from "@/lib/site";

declare global { interface Window { umami?: { track: (name: string, data?: Record<string, string>) => void } } }

/**
 * Umami visitor statistics. Page views are counted by its script, on the live domain only.
 * Clicks on anything with data-track="name" are sent as events, with data-track-detail as extra information.
 * (Umami's own data-umami-event reloads the page on links, which would break the smooth scrolling.)
 */
export function Analytics() {
  useEffect(() => {
    if (!UMAMI_ID) return;
    const onClick = (e: MouseEvent) => {
      const el = e.target instanceof Element ? e.target.closest<HTMLElement>("[data-track]") : null;
      if (!el || el.closest("details")?.open) return; // closing a question is not interesting
      const { track, trackDetail } = el.dataset;
      window.umami?.track(track!, { page: location.pathname, ...(trackDetail && { detail: trackDetail }) });
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);
  if (!UMAMI_ID) return null;
  return <Script src="https://cloud.umami.is/script.js" data-website-id={UMAMI_ID} data-domains={new URL(SITE_URL).hostname} data-exclude-hash="true" />;
}
