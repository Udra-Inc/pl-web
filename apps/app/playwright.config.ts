import { defineConfig } from "@playwright/test";

// W4: the payment flow end to end, in a real browser, against a local Anvil with the real contracts and the real API.
// `e2e/stack.sh` starts the chain + API; both web apps are built for the local chain with the test wallet (never for
// Sepolia). W8 adds the pay app (`apps/pay`) on its own port, a separate origin like in production (D66).
// Run: `npm run e2e` (needs the checkouts and Postgres named in e2e/stack.sh).
const WEB = "http://localhost:3100";
const PAY = "http://localhost:3102";
const LOCAL_BUILD = {
  NEXT_PUBLIC_HUB_CHAIN: "anvil",
  NEXT_PUBLIC_E2E_WALLET: "1",
  NEXT_PUBLIC_API_URL: "http://localhost:3001",
  NEXT_PUBLIC_REOWN_PROJECT_ID: "",
};

export default defineConfig({
  testDir: "e2e",
  testMatch: "**/*.e2e.ts",
  fullyParallel: false,
  workers: 1, // one chain, one flow: tests run in order
  timeout: 120_000,
  expect: { timeout: 20_000 },
  retries: 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: WEB,
    trace: "retain-on-failure",
    // Locally you can point at an installed Chrome; CI installs Playwright's Chromium.
    launchOptions: process.env.PLAYWRIGHT_CHROME ? { executablePath: process.env.PLAYWRIGHT_CHROME } : {},
  },
  webServer: [
    {
      command: "bash e2e/stack.sh",
      url: "http://127.0.0.1:3001/ready",
      timeout: 300_000,
      reuseExistingServer: false,
      stdout: "pipe",
    },
    {
      command: "npm run build && npx next start -p 3100",
      url: `${WEB}/payments`,
      timeout: 300_000,
      reuseExistingServer: false,
      env: { ...LOCAL_BUILD, NEXT_PUBLIC_PAY_URL: PAY },
    },
    {
      command: "npm run build -w @tpl/pay && npx next start ../pay -p 3102",
      url: PAY,
      timeout: 300_000,
      reuseExistingServer: false,
      env: LOCAL_BUILD,
    },
  ],
});
