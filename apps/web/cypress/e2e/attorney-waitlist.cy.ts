// Attorney tier placeholder: static page + waitlist stored as feedback.
describe("attorney letters waitlist", () => {
  it("is linked from the chooser and adds someone to the waitlist", () => {
    cy.visit("/stop-contact/");
    cy.get("[data-testid=attorney-link]").click();
    cy.location("pathname").should("eq", "/attorney-letters/");
    cy.get("[data-testid=lawyer-matters]").should("contain", "Copyright");
    cy.get("[data-testid=waitlist-email]").type(`cypress+atty${Date.now()}@noticefox.test`);
    cy.get("[data-testid=waitlist-state]").select("TX");
    cy.get("[data-testid=waitlist-matter]").select("trademark");
    cy.get("[data-testid=waitlist-submit]").click();
    cy.get("[data-testid=waitlist-done]").should("contain", "on the list");
  });
});
