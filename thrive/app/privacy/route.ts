import { legalPage } from "@/lib/legal";

export const dynamic = "force-dynamic"; // so a sleeping server can't stop the site from being built
export const GET = () => legalPage("privacy");
