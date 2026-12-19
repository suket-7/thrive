import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests",
  fullyParallel: true,
  workers: 4,
  reporter: "list",
  // Uses the Edge that comes with Windows. Change to "chrome" on other systems.
  use: { baseURL: process.env.BASE_URL ?? "http://localhost:3210", channel: "msedge" },
  webServer: { command: "npx next start -p 3210", port: 3210, reuseExistingServer: true },
});
