/// <reference types="cypress" />
// Test-mode switch: set the cookie the API looks for (only honoured when the
// API runs with ALLOW_TEST_MODE_COOKIE=true). Cookie lives on localhost, which
// covers both :3000 and :4000 in local dev.
Cypress.Commands.add("enableTestMode", () => {
  cy.setCookie("nf_test_mode", "1", { domain: "localhost", path: "/", sameSite: "lax" });
});

// Latest mock email for an address, straight from the API's mock_outbox.
Cypress.Commands.add("lastMockEmail", (to: string) => {
  return cy.request(`${Cypress.env("apiOrigin")}/v1/mock/outbox?to=${encodeURIComponent(to)}`).its("body");
});

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Cypress {
    interface Chainable {
      enableTestMode(): Chainable<void>;
      lastMockEmail(to: string): Chainable<{ emails: Array<{ id: number; to_email: string; subject: string }> }>;
    }
  }
}
export {};
