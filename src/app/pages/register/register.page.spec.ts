import { RegisterPage } from './register.page';

function createPage() {
  const api = { register: () => { throw new Error('API should not be called for invalid input'); } } as never;
  const router = { navigate: () => Promise.resolve(true) } as never;
  return new RegisterPage(api, router);
}

describe('RegisterPage validation', () => {
  it('shows a validation message for an invalid age', () => {
    const page = createPage();
    page.firstName = 'Test';
    page.lastName = 'User';
    page.email = 'test@example.com';
    page.age = 0;
    page.password = 'password123';
    page.register();
    expect(page.message()).toContain('age between 1 and 120');
  });

  it('shows a validation message for a weak password', () => {
    const page = createPage();
    page.firstName = 'Test';
    page.lastName = 'User';
    page.email = 'test@example.com';
    page.age = 25;
    page.password = 'short';
    page.register();
    expect(page.message()).toContain('Password must be between 8 and 128 characters');
  });
});
