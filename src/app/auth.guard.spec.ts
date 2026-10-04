import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { firstValueFrom, Observable, of, throwError } from 'rxjs';
import { ApiService } from './services/api.service';
import { SessionService } from './services/session.service';
import { authGuard, roleGuard, rootGuard } from './auth.guard';

describe('route guards', () => {
  const loginUrl = { toString: () => '/login' };
  const dashboardUrl = { toString: () => '/dashboard' };

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        { provide: Router, useValue: { parseUrl: (url: string) => url === '/login' ? loginUrl : dashboardUrl } },
        { provide: ApiService, useValue: { getProfile: () => of({ id: 1 }) } },
        SessionService,
      ],
    });
  });

  const route = { data: {}, paramMap: { get: () => null } } as never;
  const state = {} as never;

  it('sends a stored user to dashboard after server validation', async () => {
    localStorage.setItem('currentUser', JSON.stringify({ id: 1, role: 'superAdmin' }));
    TestBed.overrideProvider(ApiService, {
      useValue: { getProfile: () => of({ id: 1 }) },
    });
    const result = TestBed.runInInjectionContext(() => rootGuard(route, state));
    expect(await firstValueFrom(result as Observable<unknown>)).toBe(dashboardUrl);
  });

  it('redirects unauthenticated users to login', () => {
    expect(TestBed.runInInjectionContext(() => authGuard(route, state))).toBe(loginUrl);
  });

  it('allows a stored user through after server profile validation', async () => {
    localStorage.setItem('currentUser', JSON.stringify({ id: 1, role: 'user' }));
    const result = TestBed.runInInjectionContext(() => authGuard(route, state));
    expect(await firstValueFrom(result as Observable<unknown>)).toBe(true);
  });

  it('clears a stale stored user when server validation fails', async () => {
    localStorage.setItem('currentUser', JSON.stringify({ id: 1, role: 'user' }));
    TestBed.overrideProvider(ApiService, { useValue: { getProfile: () => throwError(() => ({ status: 401 })) } });
    const result = TestBed.runInInjectionContext(() => authGuard(route, state));
    expect(await firstValueFrom(result as Observable<unknown>)).toBe(loginUrl);
    expect(localStorage.getItem('currentUser')).toBeNull();
  });

  it('redirects a regular user away from Super Admin routes', () => {
    localStorage.setItem('currentUser', JSON.stringify({ id: 2, role: 'user' }));
    const roleRoute = { data: { roles: ['superAdmin'] }, paramMap: { get: () => null } } as never;
    expect(TestBed.runInInjectionContext(() => roleGuard(roleRoute, state))).toBe(dashboardUrl);
  });
});
