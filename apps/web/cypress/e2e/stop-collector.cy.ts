// End-to-end: debt-collector stop letter -> preview -> mock checkout -> receipt.
const email = `cypress+stop${Date.now()}@noticefox.test`;

describe("debt-collector stop letter in test mode", () => {
  beforeEach(() => cy.enableTestMode());

  it("is reachable from the chooser and sends through the mock rails", () => {
    cy.visit("/stop-contact/");
    cy.get("[data-testid=choose-stop-collector]").click();
    cy.location("pathname").should("eq", "/wizard/stop-collector/");
    cy.get("main[data-hydrated]");

    // About: can't continue without the "my own account" attestation
    cy.get("[data-testid=next]").should("be.disabled");
    cy.get("[data-testid=own-account]").check();
    cy.get("[data-testid=next]").click();

    fillParty("Acme Recovery Services");
    cy.get("[data-testid=next]").click();

    cy.get("[data-testid=account-ref]").type("AR-99812");
    cy.get("[data-testid=next]").click();

    fillParty("Pat Consumer");
    cy.contains("button", /Preview my letter/).click();

    cy.get("iframe[title='Letter preview']").should("exist");
    cy.get("[data-testid=preview-close]").click();
    cy.get("[data-testid=checkout]").should("be.disabled").and("contain", "$14.99");
    cy.get("[data-testid=upl-ack]").check();
    cy.get("[data-testid=checkout]").should("be.enabled").click();

    cy.origin(Cypress.env("apiOrigin"), { args: { email } }, ({ email }) => {
      cy.contains("TEST MODE").should("exist");
      cy.get("input[name=email]").clear().type(email);
      cy.get("#mock-pay").click();
    });

    cy.location("pathname").should("eq", "/checkout/success");
    cy.get("[data-testid=success-title]", { timeout: 30000 }).should("contain", "on its way");
    cy.lastMockEmail(email).then((r) => {
      const subjects = r.emails.map((e) => e.subject);
      expect(subjects.some((s) => /would have been mailed/.test(s))).to.eq(true);
      expect(subjects.some((s) => /on its way/.test(s))).to.eq(true);
    });
  });

  it("helps someone who only gets calls from an unknown collector", () => {
    cy.visit("/stop-contact/");
    cy.get("[data-testid=choose-unknown-caller]").click();
    cy.location("pathname").should("eq", "/stop-contact/unknown-caller/");
    cy.get("[data-testid=call-script]").should("contain", "Stop calling me");
    cy.get("[data-testid=dnc-note]").should("contain", "only stops sales calls");
    cy.get("[data-testid=start-collector-letter]").click();
    cy.location("pathname").should("eq", "/wizard/stop-collector/");
  });

  it("refuses a letter whose account reference mentions police", () => {
    cy.request({
      method: "POST", url: `${Cypress.env("apiOrigin")}/v1/previews`, failOnStatusCode: false,
      body: {
        noticeTypeSlug: "stop_contact_collector", stateCode: "TX", accountRef: "call the police", ownAccount: true,
        collector: party("Acme Recovery"), consumer: party("Pat Consumer"),
      },
    }).its("status").should("eq", 422);
  });
});

function party(name: string) {
  return { name, addrLine1: "100 Congress Ave", city: "Austin", stateCode: "TX", zip: "78701" };
}

function fillParty(name: string) {
  cy.get("#wizard-panel input[placeholder*='name']").first().clear().type(name);
  cy.get("#wizard-panel input[placeholder='Street address']").clear().type("100 Congress Ave");
  cy.get("#wizard-panel input[placeholder='City']").clear().type("Austin");
  cy.get("#wizard-panel select").last().select("TX");
  cy.get("#wizard-panel input[placeholder='ZIP']").clear().type("78701");
}
