const imagePath = 'design/desktop/11.png';

function signIn(email = 'e2e-user-a@example.com', password = 'Password123!') {
  cy.visit('/login');
  cy.get('#email').type(email);
  cy.get('#password').type(password);
  cy.contains('button', 'Sign In').click();
  cy.location('pathname').should('eq', '/dashboard');
}

function signOut() {
  cy.contains('button', 'Logout').click();
  cy.location('pathname').should('eq', '/login');
}

describe('Better Chat browser workflows', () => {
  it('registers, rejects invalid login, logs in and enforces logged-out routes', () => {
    cy.visit('/login');
    cy.get('#email').type('missing@fake.test');
    cy.get('#password').type('WrongPass123');
    cy.contains('button', 'Sign In').click();
    cy.contains('.alert-error', 'Invalid email or password.').should('be.visible');

    const email = `cypress-${Date.now()}@example.com`;
    cy.visit('/register');
    cy.get('#firstName').type('Anna');
    cy.get('#lastName').type('Member');
    cy.get('#email').type(email);
    cy.get('#dateOfBirth').type('2000-05-20');
    cy.get('#password').type('CypressPassword123!');
    cy.contains('button', 'Create Account').click();
    cy.location('pathname').should('eq', '/login');

    signIn(email, 'CypressPassword123!');
    cy.contains('Welcome back, Anna').should('be.visible');
    cy.contains('Loading your workspace...').should('not.exist');
    cy.visit('/super-admin');
    cy.location('pathname').should('eq', '/dashboard');
    signOut();
    cy.visit('/dashboard');
    cy.location('pathname').should('eq', '/login');
  });

  it('edits profile, uploads a profile image, and checks group access', () => {
    signIn();
    cy.visit('/profile');
    cy.get('#firstName').clear().type('E2E Updated');
    cy.get('#lastName').clear().type('Alpha');
    cy.get('#dateOfBirth').clear().type('1994-06-15');
    cy.contains('button', 'Save Changes').click();
    cy.contains('Profile updated.').should('be.visible');

    cy.get('#profile-image').selectFile(imagePath, { force: true });
    cy.contains('Profile image updated.').should('be.visible');
    cy.get('img.profile-initial').should('be.visible').and(($image) => {
      expect($image[0].naturalWidth).to.be.greaterThan(0);
    });

    cy.get('#firstName').clear().type('Anna');
    cy.get('#lastName').clear().type('Alpha');
    cy.get('#dateOfBirth').clear().type('1995-02-21');
    cy.get('#password').clear();
    cy.contains('button', 'Save Changes').click();
    cy.contains('Profile updated.').should('be.visible');

    cy.visit('/groups');
    cy.contains('E2E Test Group').should('be.visible');
    cy.visit('/groups/2001');
    cy.contains('E2E Test Group').should('be.visible');
    cy.visit('/group-admin/2002');
    cy.location('pathname').should('eq', '/dashboard');
  });

  it('approves membership, manages a channel, and reviews a group-scoped report', () => {
    signIn('e2e-user-c@example.com');
    cy.visit('/groups');
    cy.contains('.group-card', 'E2E Test Group').within(() => {
      cy.contains('button', 'Request to Join').click();
    });
    cy.contains('.badge-pending', 'Pending').should('be.visible');
    signOut();

    signIn();
    cy.visit('/group-admin/2001');
    cy.get('details.admin-section').contains('summary', 'Join Requests').click();
    cy.contains('button', 'Approve').click();
    cy.contains('No pending join requests.').should('be.visible');

    cy.get('details.admin-section').contains('summary', 'Channels').click();
    cy.get('[aria-label="New channel name"]').type('cypress-events');
    cy.get('[aria-label="New channel description"]').type('Cypress channel workflow');
    cy.contains('button', 'Create Channel').click();
    cy.contains('cypress-events').should('be.visible');

    cy.contains('.member-row', 'E2E Gamma').within(() => cy.contains('button', 'Report User').click());
    cy.get('[role="dialog"] textarea').type('Cypress group report');
    cy.get('[role="dialog"]').contains('button', 'Submit').click();
    cy.contains('Report submitted for Group Admin review.').should('be.visible');
    cy.reload();
    cy.get('details.admin-section').contains('summary', 'Pending Reports').click();
    cy.contains('.request-row', 'Cypress group report').within(() => cy.contains('button', 'Approve').click());
    cy.contains('No pending reports.').should('be.visible');
  });

  it('allows Super Admin management and blocks a regular user', () => {
    signIn('e2e-superadmin@example.com');
    cy.visit('/super-admin');
    cy.contains('h1', 'Super Admin').should('be.visible');
    cy.get('details.admin-panel').contains('summary', 'Users').click();
    cy.get('.user-row:not(.heading) button.view-button').first().click();
    cy.get('[role="dialog"]').should('be.visible');
    cy.get('[aria-label="Close user details"]').click();
    signOut();

    signIn();
    cy.visit('/super-admin');
    cy.location('pathname').should('eq', '/dashboard');
    cy.visit('/chat-room/2001/2001');
    cy.contains('# general').should('be.visible');
    cy.get('.members-heading span').should('contain', '1');
    cy.task('startTypingPeer', { email: 'e2e-user-b@example.com', password: 'Password123!' });
    cy.get('.members-heading span').should('contain', '2');
    cy.contains('.typing-indicator', 'E2E Beta is typing...').should('be.visible');
    cy.task('stopSocketPeer');
    cy.get('.members-heading span').should('contain', '1');
    cy.task('sendSocketPeerMessage', {
      email: 'e2e-user-b@example.com',
      password: 'Password123!',
      content: 'E2E Beta: Socket.IO message received in the other connected client.',
    });
    cy.contains('.messages', 'E2E Beta: Socket.IO message received in the other connected client.').should('be.visible');

    cy.get('label.attach-button input[type="file"]').selectFile(imagePath, { force: true });
    cy.get('input[name="message"]').type('A real image shared in the channel.');
    cy.contains('button', 'Send').click();
    cy.get('img.chat-image').should('be.visible').and(($image) => {
      expect($image[0].naturalWidth).to.be.greaterThan(0);
    });
    cy.get('img.message-avatar').should('be.visible').and(($image) => {
      expect($image[0].naturalWidth).to.be.greaterThan(0);
    });
  });

  it('keeps mobile login, groups and chat within a 390px viewport', () => {
    cy.viewport(390, 844);
    cy.visit('/login');
    cy.contains('Welcome Back').should('be.visible');
    cy.document().its('documentElement.scrollWidth').should('be.at.most', 390);
    signIn();
    cy.contains('Loading your workspace...').should('not.exist');

    cy.visit('/groups');
    cy.contains('E2E Test Group').should('be.visible');
    cy.document().its('documentElement.scrollWidth').should('be.at.most', 390);
    cy.visit('/chat-room/2001/2001');
    cy.contains('# general').should('be.visible');
    cy.document().its('documentElement.scrollWidth').should('be.at.most', 390);
  });
});
