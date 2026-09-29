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

  it('stores and reads the current user without a password', () => {
    const service = new SessionService();
    service.setSession(user, 'signed-test-token');
    expect(service.getCurrentUser()).toEqual(user);
    expect(service.getToken()).toBe('signed-test-token');
    expect(localStorage.getItem('currentUser')).not.toContain('password');
  });

  it('clears malformed sessions instead of throwing', () => {
    localStorage.setItem('currentUser', '{bad json');
    const service = new SessionService();
    expect(service.getCurrentUser()).toBeNull();
    expect(localStorage.getItem('currentUser')).toBeNull();
    expect(localStorage.getItem('authToken')).toBeNull();
  });

  it('clears user and token state on logout', () => {
    const service = new SessionService();
    service.setSession(user, 'signed-test-token');
    service.clear();
    expect(service.getCurrentUser()).toBeNull();
    expect(service.getToken()).toBeNull();
  });
});
