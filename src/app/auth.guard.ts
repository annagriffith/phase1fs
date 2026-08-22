import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

export const authGuard: CanActivateFn = () => {
  const hasCurrentUser = localStorage.getItem('currentUser') !== null;
  return hasCurrentUser || inject(Router).parseUrl('/login');
};