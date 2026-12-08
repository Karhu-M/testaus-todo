
describe ('Tehtävien lajittelu prioriteetin mukaan', () => {
  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit('http://localhost:5500/public/index.html');

    const tasks = [
      { topic: 'Tehtävä 1', priority: 'high', status: 'todo', description: 'Kuvaus 1' },
      { topic: 'Tehtävä 2', priority: 'medium', status: 'in-progress', description: 'Kuvaus 2' },
      { topic: 'Tehtävä 3', priority: 'low', status: 'done', description: 'Kuvaus 3' },
    ];

    tasks.forEach(({ topic, priority, status, description }) => {
      cy.get('#topic').clear().type(topic);
      cy.get('#priority').select(priority);
      cy.get('#status').select(status);
      cy.get('#description').clear().type(description);
      cy.get('#task-form').submit();
    });
  }); 
});


it('suodattaa listan valitun prioriteetin mukaan ja palauttaa kaikki All-napilla', () => {
  // Alkutilanteessa kaikki 3 tehtävää näkyvät
  cy.get('#task-list').should('contain', 'Tehtävä 1');
  cy.get('#task-list').should('contain', 'Tehtävä 2');
  cy.get('#task-list').should('contain', 'Tehtävä 3');

  // 1. Suodata: High
  cy.get('[data-filter="high"]').click().should('have.class', 'active');
  cy.get('#task-list').should('contain', 'Tehtävä 1');
  cy.get('#task-list').should('not.contain', 'Tehtävä 2');
  cy.get('#task-list').should('not.contain', 'Tehtävä 3');

  // 2. Suodata: Medium 
  cy.get('[data-filter="medium"]').click().should('have.class', 'active');
  cy.get('[data-filter="high"]').should('not.have.class', 'active');
  cy.get('#task-list').should('contain', 'Viikkopalaverin muistio');
  cy.get('#task-list').should('not.contain', 'Kriittinen bugikorjaus');
  cy.get('#task-list').should('not.contain', 'Dokumentaation siistiminen');

  // 3. Suodata: Low
  cy.get('[data-filter="low"]').click().should('have.class', 'active');
  cy.get('#task-list').should('contain', 'Dokumentaation siistiminen');
  cy.get('#task-list').should('not.contain', 'Kriittinen bugikorjaus');
  cy.get('#task-list').should('not.contain', 'Viikkopalaverin muistio');


  // 4. Poista suodatus: All palauttaa kaikki tehtävät näkyviin
  cy.get('[data-filter="all"]').click().should('have.class', 'active');
  cy.get('#task-list').should('contain', 'Kriittinen bugikorjaus');
  cy.get('#task-list').should('contain', 'Viikkopalaverin muistio');
  cy.get('#task-list').should('contain', 'Dokumentaation siistiminen');
});

  


  it('näyttää empty-state-viestin jos valitulle prioriteetille ei ole tehtäviä', () => {
    // Hyväksytään window.confirm automaattisesti poiston yhteydessä
    cy.on('window:confirm', () => true);

    cy.contains('.task', 'Dokumentaation siistiminen')
      .find('[data-action="delete"]')
      .click();

    cy.get('[data-filter="low"]').click();
    cy.get('#empty-state').should('be.visible');

    // All-painike palauttaa jäljellä olevat tehtävät ja piilottaa empty-staten
    cy.get('[data-filter="all"]').click();
    cy.get('#empty-state').should('not.be.visible');
    cy.get('#task-list').should('contain', 'Kriittinen bugikorjaus');
    cy.get('#task-list').should('contain', 'Viikkopalaverin muistio');
  });
