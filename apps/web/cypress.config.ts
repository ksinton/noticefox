import { defineConfig } from "cypress";

// Runs against the local stack: web on :3000, API on :4000 with
// ALLOW_TEST_MODE_COOKIE=true in .env. The nf_test_mode cookie flips every
// API call the browser makes to mock payments / mail / email.
export default defineConfig({
  e2e: {
    baseUrl: process.env.CYPRESS_BASE_URL ?? "http://localhost:3000",
    env: { apiOrigin: process.env.CYPRESS_API_ORIGIN ?? "http://localhost:4000" },
    supportFile: "cypress/support/e2e.ts",
    specPattern: "cypress/e2e/**/*.cy.ts",
    video: false,
    defaultCommandTimeout: 15000,
  },
});
