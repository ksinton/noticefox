// Free protective-order kit: state + relationship lookup, incident log, PDF download.
// Nothing is saved, so there is no checkout to walk through.
describe("protective-order kit", () => {
  it("shows the usual order and downloads a PDF", () => {
    cy.visit("/stop-contact/");
    cy.get("[data-testid=choose-protective-kit]").click();
    cy.location("pathname").should("eq", "/protective-order-kit/");
    cy.get("main[data-hydrated]");
    cy.get("[data-testid=hotline]").should("contain", "1-800-799-7233");
    cy.get("[data-testid=kit-download]").should("be.disabled");

    cy.get("[data-testid=kit-state]").select("MA");
    cy.get("[data-testid=kit-relationship]").select("neighbor");
    cy.get("[data-testid=kit-orders]").should("contain", "Harassment Prevention Order (c. 258E)");

    cy.get("[data-testid=incident-date-0]").type("2026-11-28");
    cy.get("[data-testid=incident-channel-0]").select("text");
    cy.get("[data-testid=incident-what-0]").type("Sent 14 texts overnight.");

    cy.intercept("POST", "**/v1/protective-kit").as("kit");
    cy.get("[data-testid=kit-download]").should("be.enabled").click();
    cy.wait("@kit").its("response.statusCode").should("eq", 200);
  });

  it("says when a state has no court details yet", () => {
    cy.visit("/protective-order-kit/");
    cy.get("main[data-hydrated]");
    cy.get("[data-testid=kit-state]").select("CO");
    cy.get("[data-testid=kit-unsupported]").should("be.visible");
  });
});
