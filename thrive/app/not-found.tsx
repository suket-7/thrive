import type { Metadata } from "next";
import { Nav } from "@/components/Nav";
import { Footer, Glass } from "@/components/ui";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <>
      <Nav />
      <main className="page lost" id="main">
        <h1>We couldn&apos;t find that page</h1>
        <p>The link may be old, or the address may have a typo.</p>
        <Glass href="/">Back to home</Glass>
      </main>
      <Footer />
    </>
  );
}
