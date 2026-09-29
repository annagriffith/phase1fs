import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { SessionService } from './session.service';
import { SocketService } from './socket.service';

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const session = inject(SessionService);
  const token = session.getToken();
  if (!token || !request.url.startsWith('http://localhost:3000/api/')) return next(request);
  const router = inject(Router);
  const socket = inject(SocketService);
  return next(request.clone({ setHeaders: { Authorization: `Bearer ${token}` } })).pipe(
    catchError((error) => {
      if (error.status === 401 && !/\/api\/(login|register|setup)(\/|$)/.test(request.url)) {
        session.clear();
        socket.disconnect();
        void router.navigateByUrl('/login');
      }
      return throwError(() => error);
    })
  );
};