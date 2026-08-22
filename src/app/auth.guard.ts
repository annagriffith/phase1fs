import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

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