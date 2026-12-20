"use client";
import { useRef, useState, type FormEvent } from "react";
import { WAITLIST_KEY, WAITLIST_URL } from "@/lib/site";

/** Where the visitor came from, e.g. "instagram" for a link with ?from=instagram. Read on arrival, because the site's own links drop it. */
const from = typeof window === "undefined" ? undefined : new URLSearchParams(location.search).get("from") ?? undefined;

export function WaitlistForm() {
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);

  async function join(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (state === "sending") return;
    const data = new FormData(e.currentTarget);
    const email = String(data.get("email")).trim();
    const fail = (message: string) => { setState("idle"); setError(message); input.current?.focus(); };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return fail("Please check your email address.");
    setError("");
    setState("sending");
    try {
      const res = await fetch(WAITLIST_URL, {
        method: "POST",
        headers: { Authorization: `Bearer ${WAITLIST_KEY}`, "Content-Type": "application/json" },
        signal: AbortSignal.timeout(20_000),
        body: JSON.stringify({ email, company: data.get("company"), from }),
      });
      if (res.ok) {
        window.umami?.track("waitlist-join", { page: location.pathname });
        return setState("done");
      }
      fail(res.status === 429 ? "Too many attempts. Please try again in an hour." : res.status === 400 ? "Please check your email address." : "That didn't work. Please try again in a minute.");
    } catch {
      fail("We couldn't reach the server. Check your connection and try again.");
    }
  }

  if (state === "done") {
    return (
      <div className="wait-done" role="status">
        <h2>You&apos;re on the list.</h2>
        <p>We&apos;ll email you when Thrive is ready.</p>
      </div>
    );
  }
  return (
    <form className="wait-form" onSubmit={join} noValidate>
      <div className="wait-row">
        <input ref={input} name="email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} maxLength={254} required placeholder="Your email" aria-label="Your email" aria-invalid={!!error} aria-describedby={error ? "wait-error" : undefined} />
        <button type="submit" disabled={state === "sending"}>{state === "sending" ? "Joining…" : "Join waitlist"}</button>
      </div>
      <div className="trap" aria-hidden="true"><label>Company<input name="company" tabIndex={-1} autoComplete="off" /></label></div>
      {error && <p className="wait-error" id="wait-error" role="alert">{error}</p>}
      <p className="wait-note">We&apos;ll only use your email to tell you when Thrive is ready. <a href="/privacy">Privacy policy</a></p>
    </form>
  );
}
