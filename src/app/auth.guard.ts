import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of, switchMap } from 'rxjs';
import { ApiService } from './services/api.service';
import { SessionService } from './services/session.service';

export const rootGuard: CanActivateFn = () => {
  const api = inject(ApiService);
  const router = inject(Router);
  const session = inject(SessionService);

  return api.getSetupStatus().pipe(
    switchMap(({ setupRequired }) => {
      if (setupRequired) {
        session.clear();
        return of(router.parseUrl('/setup'));
      }

      const user = session.getCurrentUser();
      if (!user || !session.getToken()) {
        session.clear();
        return of(router.parseUrl('/login'));
      }

      return api.getProfile(user.id).pipe(
        map(() => router.parseUrl('/dashboard')),
        catchError(() => {
          session.clear();
          return of(router.parseUrl('/login'));
        })
      );
    }),
    catchError(() => of(router.parseUrl('/login')))
  );
};

export const authGuard: CanActivateFn = () => {
  const api = inject(ApiService);
  const router = inject(Router);
  const session = inject(SessionService);
  const user = session.getCurrentUser();
  if (!user || !session.getToken()) {
    session.clear();
    return router.parseUrl('/login');
  }

  return api.getProfile(user.id).pipe(
    map(() => true),
    catchError(() => {
      session.clear();
      return of(router.parseUrl('/login'));
    })
  );
};

export const roleGuard: CanActivateFn = (route) => {
  const storedUser = localStorage.getItem('currentUser');
  const requiredRoles = route.data['roles'] as string[] | undefined;

  if (!storedUser) {
    return inject(Router).parseUrl('/login');
  }

  try {
    const user = JSON.parse(storedUser) as { role?: string };
    return !requiredRoles?.length || requiredRoles.includes(user.role || '')
      ? true
      : inject(Router).parseUrl('/dashboard');
  } catch {
    localStorage.removeItem('currentUser');
    return inject(Router).parseUrl('/login');
  }
};

export const groupAdminGuard: CanActivateFn = (route) => {
  const router = inject(Router);
  const api = inject(ApiService);
  const storedUser = localStorage.getItem('currentUser');
  const groupId = Number(route.paramMap.get('groupId'));
  if (!storedUser || !Number.isInteger(groupId)) {
    return router.parseUrl('/dashboard');
  }

  const user = JSON.parse(storedUser) as { id: number; role?: string };

  return api.getGroupDetails(groupId, user.id).pipe(
    map((group) => group.adminIds.includes(user.id) ? true : router.parseUrl('/dashboard')),
    catchError(() => of(router.parseUrl('/dashboard')))
  );
};