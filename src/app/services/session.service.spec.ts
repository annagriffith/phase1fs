import { SessionService } from './session.service';

const user = {
  id: 7,
  email: 'member@example.com',
  firstName: 'Test',
  lastName: 'Member',
  dateOfBirth: '2000-01-01',
  role: 'user' as const,
  banned: false,
};

describe('SessionService', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  it('stores only the current identity and display fields', () => {
    const service = new SessionService();
    service.setCurrentUser(user);
    expect(service.getCurrentUser()).toEqual({ id: 7, firstName: 'Test', lastName: 'Member', role: 'user', age: 26 });
    expect(localStorage.getItem('currentUser')).not.toContain('email');
    expect(localStorage.getItem('currentUser')).not.toContain('dateOfBirth');
    expect(localStorage.getItem('currentUser')).not.toContain('password');
  });

  it('clears malformed sessions instead of throwing', () => {
    localStorage.setItem('currentUser', '{bad json');
    const service = new SessionService();
    expect(service.getCurrentUser()).toBeNull();
    expect(localStorage.getItem('currentUser')).toBeNull();
  });

  it('clears the current user on logout', () => {
    const service = new SessionService();
    service.setCurrentUser(user);
    service.clear();
    expect(service.getCurrentUser()).toBeNull();
  });
});
