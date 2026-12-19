import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests",
  fullyParallel: true,
  workers: 4,
  reporter: "list",
  // Uses the Edge that comes with Windows. Elsewhere, run with PW_CHANNEL=chrome.
  use: { baseURL: process.env.BASE_URL ?? "http://localhost:3210", channel: process.env.PW_CHANNEL ?? "msedge" },
  webServer: { command: "npx next start -p 3210", port: 3210, reuseExistingServer: true },
});
