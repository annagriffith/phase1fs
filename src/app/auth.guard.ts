import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { ApiService } from './services/api.service';

export const authGuard: CanActivateFn = () => {
  const hasCurrentUser = localStorage.getItem('currentUser') !== null;
  return hasCurrentUser || inject(Router).parseUrl('/login');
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
  if (user.role === 'superAdmin') {
    return true;
  }

  return api.getGroupDetails(groupId, user.id).pipe(
    map((group) => group.adminIds.includes(user.id) ? true : router.parseUrl('/dashboard')),
    catchError(() => of(router.parseUrl('/dashboard')))
  );
};