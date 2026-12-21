// End-to-end: invoice wizard -> preview -> mock checkout -> fulfilment -> receipt.
// Nothing real happens: payment is recorded in checkout_sessions, the letter
// PDF is "mailed" to the sender's inbox via mock_outbox.
const email = `cypress+${Date.now()}@noticefox.test`;

describe("invoice flow in test mode", () => {
  beforeEach(() => cy.enableTestMode());

  it("sends a certified demand letter through the mock rails", () => {
    cy.visit("/wizard/invoice/");
    cy.get("main[data-hydrated]");                             // wait for React to attach
    cy.get("#wizard-panel select").first().select("TX");
    cy.contains("button", "Continue").click();

    cy.get("#wizard-panel input[inputmode='decimal']").clear().type("1250");
    cy.get("#wizard-panel input[placeholder*='invoice']").first().type("Website redesign, invoice 1042");
    cy.contains("button", "Continue").click();

    cy.get("#wizard-panel input[type='date']").first().type("2026-07-15");
    cy.contains("button", "Continue").click();

    cy.contains("button", "Continue").click();                 // escalation: keep "none"
    cy.get("#wizard-panel input[type='checkbox']").first().check();
    cy.contains("button", "Continue").click();

    cy.contains(/Certified Letter/).should("exist");          // plan loaded
    cy.contains("button", /Preview my letter/).click();

    // recipient, then sender
    fillParty("Acme Widgets LLC");
    cy.contains("button", "Continue").click();
    fillParty("Kim Sinton");
    cy.contains("button", "Render my preview").click();

    cy.get("iframe[title='Letter preview']").should("exist");
    cy.get("[data-testid=preview-modal]").should("exist");   // opens full-size by itself
    cy.get("[data-testid=preview-close]").click();
    cy.get("[data-testid=preview-modal]").should("not.exist");
    // Required "no legal advice" acknowledgment: checkout stays disabled until ticked.
    cy.get("[data-testid=checkout]").should("be.disabled");
    cy.get("[data-testid=upl-ack]").check();
    cy.get("[data-testid=checkout]").should("be.enabled").click();

    // Mock checkout page is served by the API
    cy.origin(Cypress.env("apiOrigin"), { args: { email } }, ({ email }) => {
      cy.contains("TEST MODE").should("exist");
      cy.get("input[name=email]").clear().type(email);
      cy.get("#mock-pay").click();
    });

    cy.location("pathname").should("eq", "/checkout/success");
    cy.get("[data-testid=test-mode-banner]").should("exist");
    cy.get("[data-testid=success-title]", { timeout: 30000 }).should("contain", "on its way");

    cy.lastMockEmail(email).then((r) => {
      const subjects = r.emails.map((e) => e.subject);
      expect(subjects.some((s) => /would have been mailed/.test(s))).to.eq(true);   // mock mail
      expect(subjects.some((s) => /on its way/.test(s))).to.eq(true);              // receipt
    });
  });
});

function fillParty(name: string) {
  cy.get("#wizard-panel input[placeholder*='name']").first().clear().type(name);
  cy.get("#wizard-panel input[placeholder='Street address']").clear().type("100 Congress Ave");
  cy.get("#wizard-panel input[placeholder='City']").clear().type("Austin");
  cy.get("#wizard-panel select").last().select("TX");
  cy.get("#wizard-panel input[placeholder='ZIP']").clear().type("78701");
}
