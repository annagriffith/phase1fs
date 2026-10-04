import { HttpRequest } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { throwError } from 'rxjs';
import { SessionService } from './session.service';
import { SocketService } from './socket.service';
import { sessionErrorInterceptor } from './session-error.interceptor';

describe('sessionErrorInterceptor', () => {
  const session = { clear: vi.fn() };
  const socket = { disconnect: vi.fn() };
  const router = { navigateByUrl: vi.fn() };

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [
        { provide: SessionService, useValue: session },
        { provide: SocketService, useValue: socket },
        { provide: Router, useValue: router },
      ],
    });
  });

  function send401(url: string): void {
    const request = new HttpRequest('GET', url);
    TestBed.runInInjectionContext(() => {
      sessionErrorInterceptor(request, () => throwError(() => ({ status: 401 }))).subscribe({ error: () => undefined });
    });
  }

  it('clears the local session and disconnects chat on a protected API 401', () => {
    send401('http://localhost:3100/api/users/7/profile');
    expect(session.clear).toHaveBeenCalledOnce();
    expect(socket.disconnect).toHaveBeenCalledOnce();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/login');
  });

  it('leaves login and registration errors on the login page', () => {
    send401('http://localhost:3100/api/login');
    send401('http://localhost:3100/api/register');
    expect(session.clear).not.toHaveBeenCalled();
    expect(socket.disconnect).not.toHaveBeenCalled();
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });
});
