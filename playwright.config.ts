import { defineConfig, devices } from "@playwright/test";
import { isLocalUrl } from "./scripts/local-url.mjs";

// Written by scripts/create-local-users.mjs. Variables already set win, so the
// check below also covers a hosted URL exported in the shell.
process.loadEnvFile(".env.test.local");
if (!isLocalUrl(process.env.NEXT_PUBLIC_SUPABASE_URL)) {
  throw new Error("The e2e tests only run against a local Supabase URL.");
}

// The same in every worker, so that both projects, which share the test users,
// write the same values within one run.
process.env.E2E_RUN_ID ??= String(Date.now());

const port = 3100;
const baseURL = `http://localhost:${port}`;

export default defineConfig({
  testDir: "e2e",
  forbidOnly: !!process.env.CI,
  // Local Supabase allows 30 sign-ins per 5 minutes: one worker per project
  // keeps a run around 10.
  fullyParallel: false,
  timeout: 60_000,
  reporter: "list",
  // Traces, videos and screenshots could capture sessions.
  use: { baseURL, trace: "off", video: "off", screenshot: "off" },
  projects: [
    {
      name: "iphone-webkit",
      use: {
        browserName: "webkit",
        viewport: { width: 440, height: 956 },
        deviceScaleFactor: 3,
        isMobile: true,
        hasTouch: true,
      },
    },
    { name: "desktop-chromium", use: devices["Desktop Chrome"] },
  ],
  webServer: {
    // The build inlines the variables loaded above, which win over .env files.
    command: `npm run build && npm run start -- -p ${port}`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
