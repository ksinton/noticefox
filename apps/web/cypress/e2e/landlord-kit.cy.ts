// Prepare-only state (CA): free kit is emailed, no checkout page involved.
const email = `cypress-kit+${Date.now()}@noticefox.test`;

describe("landlord free kit in test mode", () => {
  beforeEach(() => cy.enableTestMode());

  it("emails the California notice + service kit", () => {
    cy.visit("/wizard/landlord/");
    cy.get("main[data-hydrated]");                             // wait for React to attach
    cy.get("#wizard-panel select").first().select("CA");
    cy.contains("Heads up", { timeout: 15000 }).should("exist");       // prepare-only warning loaded
    cy.contains("button", "Continue").click();

    cy.get("#wizard-panel input[inputmode='decimal']").clear().type("1500");
    cy.get("#wizard-panel input[placeholder='August 2026']").type("August 2026");
    cy.contains("button", "Continue").click();

    cy.get("#wizard-panel input[placeholder='Street address']").type("2 Elm St");
    cy.get("#wizard-panel input[placeholder='City']").type("Los Angeles");
    cy.get("#wizard-panel input[placeholder='ZIP']").type("90001");
    cy.contains("button", "Continue").click();

    // CA extras: phone + payment hours
    cy.get("#wizard-panel input[type='tel']").type("555-010-0100");
    cy.get("#wizard-panel input[placeholder^='Payment hours']").type("Mon–Fri 9am–5pm");
    cy.contains("button", "Continue").click();

    fillParty("Terry Tenant");
    cy.contains("button", "Continue").click();
    fillParty("Pat Landlord");
    cy.contains("button", "Continue").click();

    cy.contains(/Notice Prep Kit/).should("exist");
    cy.contains("button", /Preview my notice/).click();

    cy.get("iframe[title='Notice preview']").should("exist");
    cy.get("[data-testid=preview-modal]").should("exist");   // opens full-size by itself
    cy.get("[data-testid=preview-close]").click();
    cy.get("[data-testid=preview-modal]").should("not.exist");
    cy.get("[data-testid=kit-email]").clear().type(email);
    // Required "no legal advice" acknowledgment: checkout stays disabled until ticked.
    cy.get("[data-testid=checkout]").should("be.disabled");
    cy.get("[data-testid=upl-ack]").check();
    cy.get("[data-testid=checkout]").should("be.enabled").click();

    cy.location("pathname").should("eq", "/checkout/success");
    cy.get("[data-testid=success-title]", { timeout: 30000 }).should("contain", "on its way");
    cy.lastMockEmail(email).then((r) => {
      expect(r.emails.some((e) => /ready to serve/.test(e.subject))).to.eq(true);
    });
  });
});

function fillParty(name: string) {
  cy.get("#wizard-panel input[placeholder*='name']").first().clear().type(name);
  cy.get("#wizard-panel input[placeholder='Street address']").clear().type("1 Main St");
  cy.get("#wizard-panel input[placeholder='City']").clear().type("Los Angeles");
  cy.get("#wizard-panel select").last().select("CA");
  cy.get("#wizard-panel input[placeholder='ZIP']").clear().type("90001");
}
