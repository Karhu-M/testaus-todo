// cypress testit
const BASE_URL = 'http://localhost:5500/public/index.html';

beforeEach(() => {
  cy.clearLocalStorage();
  cy.visit(BASE_URL);
});

describe('Tehtävän CRUD-elinkaari', () => {
  it('luo, lukee, muokkaa ja poistaa tehtävän yhtenä käyttäjäpolkuna', () => {
    
    // 1. CREATE: Luodaan uusi tehtävä kaikilla kentillä
    cy.get('#topic').type('Projektin julkaisu');
    cy.get('#priority').select('high');
    cy.get('#status').select('in-progress');
    cy.get('#description').type('Tarkista testit ja vie tuotantoon');
    cy.get('#save-btn').click();

    // 2. READ: Varmistetaan tehtävän ilmestyminen listalle ja oikea prioriteettitunniste
    cy.get('#task-list .task').should('have.length', 1);  
    cy.get('#task-list .task').first().within(() => {
      cy.contains('.title', 'Projektin julkaisu').should('be.visible');
      cy.contains('.desc', 'Tarkista testit ja vie tuotantoon').should('be.visible');
      cy.get('.badge.prio-high').should('contain', 'High');
    });

    // 3. UPDATE: Avataan muokkaus, päivitetään tiedot ja vaihdetaan tila arvoon "done"
    cy.get('#task-list [data-action="edit"]').click();
    cy.get('#topic').clear().type('Projektin julkaisu (Valmis)');
    cy.get('#status').select('done');
    cy.get('#save-btn').click();

    // Varmistetaan päivitys listalta (ei uutta riviä)
    cy.get('#task-list .task').should('have.length', 1);
    cy.get('#task-list .task').first().should('contain', 'Projektin julkaisu (Valmis)');
    cy.get('#task-list .task').first().should('contain', 'Done'); // tai tarkista esim. .badge

    // 4. DELETE: Poistetaan tehtävä listalta (Cypress hyväksyy window.confirm-ikkunan automaattisesti)
    cy.get('#task-list [data-action="delete"]').click();

    // Varmistetaan, että lista on jälleen tyhjä
    cy.get('#task-list .task').should('have.length', 0);
    cy.get('#empty-state').should('be.visible');
  });
});


describe ('Tehtävän luonti pelkillä pakollisilla tiedoilla', () => {
  it('luo tehtävän pelkällä otsikolla ja käyttää muille kentille oletusarvoja', () => {
    cy.clearLocalStorage();
    cy.visit('http://localhost:5500/public/index.html');

    // 1. Syötetään vain pakollinen otsikko ja tallennetaan
    cy.get('#topic').type('Pelkkä otsikko');
    cy.get('#save-btn').click();

    // 2. Varmistetaan, että tehtävä tallentui listaan oletusarvoilla
    cy.get('#task-list .task').should('have.length', 1);    
    cy.get('#task-list .task').first().within(() => {
      cy.contains('.title', 'Pelkkä otsikko').should('be.visible');
      cy.get('.desc').should('be.empty');
      cy.get('.badge.prio-medium').should('contain', 'Medium');
    });
  });
});


describe('tehtävien pyvyvyys sivun uudelleenlatauksen yli', () => {
  it('säilyttää luodun ja muokatun tehtävän näkyvissä sivun päivityksen jälkeen', () => {
    cy.clearLocalStorage();
    cy.visit('http://localhost:5500/public/index.html');

    cy.get('#topic').type('Pysyvä tehtävä');
    cy.get('#save-btn').click();

    cy.get('#topic').type('Muokattava tehtävä');
    cy.get('#priority').select('low');
    cy.get('#save-btn').click();

    // Muokataan toista tehtävää
    cy.contains('#task-list .task', 'Muokattava tehtävä').within(() => {
      cy.get('[data-action="edit"]').click();
    });
    cy.get('#topic').clear().type('Päivitetty tehtävä');
    cy.get('#priority').select('high');
    cy.get('#save-btn').click();

    // Ladataan sivu uudelleen
    cy.reload();

    // Varmistetaan, että molemmat tehtävät ja tehdyt muutokset ovat yhä näkyvissä
    cy.get('#task-list .task').should('have.length', 2);
    cy.contains('#task-list .task', 'Pysyvä tehtävä').should('be.visible');
    cy.contains('#task-list .task', 'Päivitetty tehtävä').within(() => {
      cy.get('.badge.prio-high').should('contain', 'High');
    });
  });
});


describe('lomakkeen validointi ja rajoitukset', () => {
  it('estää tyhjän otsikon tallentamisen ja katkaisee ylipitkän otsikon', () => {
    cy.clearLocalStorage();
    cy.visit('http://localhost:5500/public/index.html');

    // 1. Yritetään tallentaa tyhjä otsikko
    cy.get('#save-btn').click();
    cy.get('#topic:invalid').should('exist');
    cy.get('#task-list .task').should('have.length', 0);

    // 2. Syötetään ylipitkä otsikko ja tarkistetaan, että se katkaistaan maxlength-arvoon
    cy.get('#topic')
      .should('have.attr', 'maxlength')
      .then((maxLenAttr) => {
        const maxLen = Number(maxLenAttr);
        const longText = 'A'.repeat(maxLen + 20);

        cy.get('#topic').type(longText);

        cy.get('#topic')
          .invoke('val')
          .should('have.length', maxLen)
          .and('eq', 'A'.repeat(maxLen));
      });
  });
});


describe('alatunnisteen /health-linkki', () => {
  it('löytyy alatunnisteesta ja avautuu uuteen välilehteen', () => {
    cy.get('footer a[href="/health"]')
      .should('be.visible')
      .and('have.attr', 'target', '_blank');
  });

  it('varmistaa, että /health-linkki ei kaada sovellusta eikä aiheuta hallitsematonta JS-virhettä', () => {
   cy.request({
      url: '/health',
      failOnStatusCode: false,
    }).then((response) => {
      expect(response.status).to.be.oneOf([200, 404]);
    });

    // Klikataan linkkiä ja varmistetaan, ettei sovellus kaadu hallitsemattomaan JS-virheeseen
    cy.get('footer a[href="/health"]').click();
    cy.get('body').should('exist').and('not.be.empty');
  });
});


describe('Suorituskyky ja kuormitustestaus', () => {
  it('renderöi suuren tehtävämäärän ja reagoi nopeasti ilman jumiutumista', () => {
    const taskCount = 500;
    const bulkTasks = Array.from({ length: taskCount }, (_, i) => ({
      id: `task-${i}`,
      topic: `Kuormitustehtävä #${i + 1}`,
      priority: i % 3 === 0 ? 'high' : i % 2 === 0 ? 'medium' : 'low',
      status: i % 4 === 0 ? 'done' : 'todo',
      description: 'Suorituskykytestin kuvaus',
      completed: i % 4 === 0,
      createdAt: Date.now() - i * 1000,
    }));


    // 1. Asetetaan localStorageen 500 tehtävää ennen sivun latausta
    cy.visit('http://localhost:5500/public/index.html', {
      onBeforeLoad(win) {
        win.localStorage.setItem('todo_tasks_v1', JSON.stringify(bulkTasks));
      }
    });

    
    // Mitataan tehtävien renderöintiaika ja varmistetaan, että se on alle 1,5 sekuntia
    cy.then(() => {
      const startRender = performance.now();
      cy.get('#task-list .task').should('have.length', taskCount).then(() => {
        const renderDuration = performance.now() - startRender;
        expect(renderDuration).to.be.lessThan(1500); // Alle 1,5 sekuntia
      });
    });

    // 2. Mitataan käyttöliittymän vasteaika tehtävää lisättäessä 
    cy.get('#topic').type('Uusi tehtävä kuorman päälle');
    cy.then(() => {
      const startAction = performance.now();
      cy.get('#save-btn').click();
      cy.get('#task-list .task').should('have.length', taskCount + 1).then(() => {
        const actionDuration = performance.now() - startAction;
        expect(actionDuration).to.be.lessThan(500); // Alle 0,5 sekuntia
      });
    });
  });
});


describe('Saavutettavuus: lomakkeen kentät ja painikkeet', () => {
  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit('http://localhost:5500/public/index.html');
  });

  describe('lomakkeen kenttien saavutettavuus', () => {
    it('varmistaa, että kaikilla lomakkeen kentillä on selkeä label ja ne ovat käytettävissä', () => {
      const fieldIds = ['topic', 'priority', 'status', 'description'];

      fieldIds.forEach((id) => {
        // 1. Varmistetaan, että kenttään viittaava <label> on olemassa ja näkyvissä
        cy.get(`#${id}`).closest('label').should('be.visible').and('not.be.empty');

      cy.get(`#${id}`)
        .should('be.visible')
        .and('not.be.disabled')
        .focus()
        .should('have.focus');
    });
  });


    describe('lomakkeen toimintopainikkeiden saavutettavuus', () => {
     it('varmistaa, että tallennus- ja nollauspainikkeet ovat näkyvissä ja käytettävissä', () => {
        cy.get('#save-btn')
         .should('be.visible')
         .and('not.be.disabled')
         .and('not.be.empty');

        // Tehtävän luonti ja tarkistus, että toimintopainikkeet ovat käytettävissä
        cy.get('#reset-btn')
        .should('be.visible')
        .and('not.be.disabled')
        .and('not.be.empty');
     });
   });
  });
}); 




