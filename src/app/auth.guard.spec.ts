import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { authGuard, roleGuard } from './auth.guard';

describe('route guards', () => {
  const loginUrl = { toString: () => '/login' };
  const dashboardUrl = { toString: () => '/dashboard' };

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [{ provide: Router, useValue: { parseUrl: (url: string) => url === '/login' ? loginUrl : dashboardUrl } }],
    });
  });

  const route = { data: {}, paramMap: { get: () => null } } as never;
  const state = {} as never;

  it('redirects unauthenticated users to login', () => {
    expect(TestBed.runInInjectionContext(() => authGuard(route, state))).toBe(loginUrl);
  });

  it('allows an authenticated user through the auth guard', () => {
    localStorage.setItem('currentUser', JSON.stringify({ id: 1, role: 'user' }));
    expect(TestBed.runInInjectionContext(() => authGuard(route, state))).toBe(true);
  });

  it('redirects a regular user away from Super Admin routes', () => {
    localStorage.setItem('currentUser', JSON.stringify({ id: 2, role: 'user' }));
    const roleRoute = { data: { roles: ['superAdmin'] }, paramMap: { get: () => null } } as never;
    expect(TestBed.runInInjectionContext(() => roleGuard(roleRoute, state))).toBe(dashboardUrl);
  });
});
