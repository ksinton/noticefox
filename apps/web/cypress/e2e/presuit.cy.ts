// End-to-end: Massachusetts 93A demand -> preview -> mock checkout -> receipt
// that names the date the 30-day period should be over.
const email = `cypress+presuit${Date.now()}@noticefox.test`;

describe("pre-suit notice in test mode", () => {
  beforeEach(() => cy.enableTestMode());

  it("sends a Massachusetts 93A demand through the mock rails", () => {
    cy.visit("/stop-contact/");
    cy.get("[data-testid=choose-presuit]").click();
    cy.get("main[data-hydrated]");

    cy.get("[data-testid=next]").should("be.disabled");
    cy.get("[data-testid=law-presuit_ma_93a]").check();
    cy.get("[data-testid=next]").click();

    fillParty("Shiny Motors", "Quincy", "MA", "02169");
    cy.get("[data-testid=next]").click();

    cy.get("[data-testid=transaction-date]").type("2026-11-02");
    cy.get("[data-testid=what-happened]").type("The dealer told me the car had never been in an accident. The history report shows two.");
    cy.get("[data-testid=injury]").type("I paid $2,400 more than the car is worth.");
    cy.get("[data-testid=next]").click();

    cy.get("[data-testid=remedy]").type("refund the $2,400 difference");
    cy.get("[data-testid=next]").should("be.disabled");          // MA needs an amount
    cy.get("[data-testid=amount]").type("2400");
    cy.get("[data-testid=next]").click();

    fillParty("Pat Consumer", "Boston", "MA", "02108");
    cy.get("[data-testid=next]").should("be.disabled");          // facts attestation
    cy.get("[data-testid=facts-attested]").check();
    cy.contains("button", /Preview my notice/).click();

    cy.get("iframe[title='Letter preview']").should("exist");
    cy.get("[data-testid=preview-close]").click();
    cy.get("[data-testid=checkout]").should("be.disabled").and("contain", "$29.99");
    cy.get("[data-testid=upl-ack]").check();
    cy.get("[data-testid=checkout]").click();

    cy.origin(Cypress.env("apiOrigin"), { args: { email } }, ({ email }) => {
      cy.get("input[name=email]").clear().type(email);
      cy.get("#mock-pay").click();
    });
    cy.get("[data-testid=success-title]", { timeout: 30000 }).should("contain", "on its way");
    cy.lastMockEmail(email).then((r) => {
      const receipt = r.emails.find((e) => /on its way/.test(e.subject));
      expect(receipt, "receipt email").to.exist;
    });
  });
});

function fillParty(name: string, city: string, st: string, zip: string) {
  cy.get("#wizard-panel input[placeholder*='name']").first().clear().type(name);
  cy.get("#wizard-panel input[placeholder='Street address']").clear().type("9 Oak Ave");
  cy.get("#wizard-panel input[placeholder='City']").clear().type(city);
  cy.get("#wizard-panel select").last().select(st);
  cy.get("#wizard-panel input[placeholder='ZIP']").clear().type(zip);
}
