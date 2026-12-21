// End-to-end: harassment stop-contact letter -> preview -> mock checkout -> receipt,
// then the one-letter-per-recipient refusal. Needs a return address saved in admin
// Settings (docs/TESTING.md §13); without one, checkout answers "temporarily unavailable".
const run = Date.now();
const email = `cypress+harass${run}@noticefox.test`;
const recipient = `Jordan Example ${run}`;

describe("harassment stop-contact letter in test mode", () => {
  beforeEach(() => cy.enableTestMode());

  it("is reachable from the chooser and sends through the mock rails", () => {
    cy.visit("/stop-contact/");
    cy.get("[data-testid=choose-stop-personal]").click();
    cy.location("pathname").should("eq", "/wizard/stop-harassment/");
    cy.get("main[data-hydrated]");

    // Safety screen: a "yes" shows the warning and the hotline, but never blocks
    cy.get("[data-testid=next]").should("be.disabled");
    cy.get("[data-testid=partner-no]").check();
    cy.get("[data-testid=threatened-yes]").check();
    cy.get("[data-testid=weapons-no]").check();
    cy.get("[data-testid=risk-warning]").should("contain", "1-800-799-7233");
    cy.get("[data-testid=next]").click();

    fillParty(recipient);
    cy.get("[data-testid=next]").click();

    cy.get("[data-testid=relationship]").select("neighbor");
    cy.get("[data-testid=ch-text]").check();
    cy.get("[data-testid=next]").click();

    fillParty("Sam Sender");
    cy.get("[data-testid=next]").click();

    // Refusal checks: all five required
    cy.get("[data-testid=misuse-warning]").should("contain", "keeps a record");
    cy.get("[data-testid=next]").should("be.disabled");
    for (const k of ["noOrderAgainstMe", "noStopLetterFromRecipient", "addressNotTracked", "truthful", "misuseWarningRead"]) {
      cy.get(`[data-testid=chk-${k}]`).check();
    }
    cy.get("[data-testid=next]").click();

    cy.get("iframe[title='Letter preview']").should("exist");
    cy.get("[data-testid=checkout]").should("be.disabled").and("contain", "$19.99");
    cy.get("[data-testid=upl-ack]").check();
    cy.get("[data-testid=checkout]").should("be.enabled").click();

    cy.origin(Cypress.env("apiOrigin"), { args: { email } }, ({ email }) => {
      cy.contains("TEST MODE").should("exist");
      cy.get("input[name=email]").clear().type(email);
      cy.get("#mock-pay").click();
    });

    cy.location("pathname").should("eq", "/checkout/success");
    cy.get("[data-testid=success-title]", { timeout: 30000 }).should("contain", "on its way");
  });

  it("refuses a second letter from the same sender to the same person", () => {
    cy.request({
      method: "POST", url: `${Cypress.env("apiOrigin")}/v1/checkout`, failOnStatusCode: false,
      body: {
        productSlug: "stop_personal_certified", uplAcknowledged: true, email,
        draft: { kind: "stop_personal", facts: facts(recipient) },
      },
    }).then((r) => {
      expect(r.status).to.eq(409);
    });
  });

  it("refuses threat wording in a name", () => {
    cy.request({
      method: "POST", url: `${Cypress.env("apiOrigin")}/v1/previews`, failOnStatusCode: false,
      body: facts("Jordan or else"),
    }).its("status").should("eq", 422);
  });
});

function party(name: string) {
  return { name, addrLine1: "100 Congress Ave", city: "Austin", stateCode: "TX", zip: "78701" };
}

function facts(recipientName: string) {
  return {
    noticeTypeSlug: "stop_contact_personal", stateCode: "TX",
    recipient: party(recipientName), sender: party("Sam Sender"), senderAddressIsAcpSubstitute: false,
    relationship: "neighbor", channels: ["text"], includeNextSteps: true,
    safety: { threatenedViolence: true, weaponsAccess: false },
    attest: { noOrderAgainstMe: true, noStopLetterFromRecipient: true, addressNotTracked: true, misuseWarningRead: true, truthful: true },
  };
}

function fillParty(name: string) {
  cy.get("#wizard-panel input[placeholder*='name']").first().clear().type(name);
  cy.get("#wizard-panel input[placeholder='Street address']").clear().type("100 Congress Ave");
  cy.get("#wizard-panel input[placeholder='City']").clear().type("Austin");
  cy.get("#wizard-panel select").last().select("TX");
  cy.get("#wizard-panel input[placeholder='ZIP']").clear().type("78701");
}
