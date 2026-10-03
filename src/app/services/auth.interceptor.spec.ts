import { HttpRequest, HttpResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { SessionService } from './session.service';
import { authInterceptor } from './auth.interceptor';

describe('authInterceptor', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        { provide: SessionService, useValue: { getToken: () => 'signed-test-token' } },
      ],
    });
  });

  function forwardedRequest(url: string): HttpRequest<unknown> {
    let forwarded: HttpRequest<unknown> | undefined;
    const request = new HttpRequest<unknown>('GET', url);
    TestBed.runInInjectionContext(() => {
      authInterceptor(request, (next) => {
        forwarded = next;
        return of(new HttpResponse({ status: 200 }));
      }).subscribe();
    });
    return forwarded!;
  }

  it('attaches the bearer token to the isolated test API on port 3100', () => {
    const request = forwardedRequest('http://localhost:3100/api/users/1/profile');
    expect(request.headers.get('Authorization')).toBe('Bearer signed-test-token');
  });

  it('continues attaching the bearer token to the normal API on port 3000', () => {
    const request = forwardedRequest('http://localhost:3000/api/users/1/profile');
    expect(request.headers.get('Authorization')).toBe('Bearer signed-test-token');
  });

  it('does not send the bearer token to an unrelated host', () => {
    const request = forwardedRequest('https://example.test/api/users/1/profile');
    expect(request.headers.has('Authorization')).toBe(false);
  });
});